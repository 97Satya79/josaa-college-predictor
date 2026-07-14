import Database from "better-sqlite3";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CATEGORIES,
  GENDERS,
  INSTITUTE_TYPES,
  STATES,
  eligibilityBand,
  quotaForRow,
  seatTypeFromInput
} from "./normalizers.js";
import { calculateSemesterFee } from "./fees.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const dbPath = process.env.JOSAA_DB || path.join(root, "data", "josaa.sqlite");
const port = Number(process.env.PORT || 3001);

const db = new Database(dbPath, { readonly: true, fileMustExist: true });
const app = express();

app.use(express.json());

function getMeta() {
  try {
    return Object.fromEntries(
      db.prepare("SELECT key, value FROM import_meta").all().map((row) => [row.key, JSON.parse(row.value)])
    );
  } catch {
    return {};
  }
}

app.get("/api/health", (_req, res) => {
  const totalRows = db.prepare("SELECT COUNT(*) AS count FROM cutoffs").get().count;
  res.json({ ok: true, totalRows, meta: getMeta() });
});

app.get("/api/options", (_req, res) => {
  const years = db.prepare("SELECT DISTINCT year FROM cutoffs WHERE year IS NOT NULL ORDER BY year DESC").all().map((r) => r.year);
  const rounds = db.prepare("SELECT DISTINCT round FROM cutoffs WHERE round BETWEEN 1 AND 6 ORDER BY round").all().map((r) => r.round);
  const institutes = db.prepare(`
    SELECT DISTINCT institute, institute_type AS instituteType, institute_state AS state
    FROM cutoffs
    ORDER BY institute
  `).all();

  res.json({
    instituteTypes: INSTITUTE_TYPES,
    categories: CATEGORIES,
    pwdOptions: ["No", "Yes"],
    genders: GENDERS,
    states: STATES,
    years,
    rounds,
    institutes,
    meta: getMeta()
  });
});

app.get("/api/stats", (_req, res) => {
  const byType = db.prepare(`
    SELECT institute_type AS instituteType, COUNT(*) AS rows, COUNT(DISTINCT institute) AS institutes
    FROM cutoffs
    GROUP BY institute_type
    ORDER BY institute_type
  `).all();
  const total = db.prepare("SELECT COUNT(*) AS rows, COUNT(DISTINCT institute) AS institutes, COUNT(DISTINCT branch) AS branches FROM cutoffs").get();
  res.json({ total, byType });
});

app.get("/api/debug-env", (req, res) => {
  res.json({
    ML_SERVICE_URL: process.env.ML_SERVICE_URL,
    keys: Object.keys(process.env).filter(k => k.includes("ML") || k.includes("SERVICE"))
  });
});

app.get("/api/predict", async (req, res) => {
  const rank = Number(req.query.rank);
  const instituteType = String(req.query.instituteType || "");
  const category = String(req.query.category || "");
  const pwd = String(req.query.pwd || "No");
  const gender = String(req.query.gender || "Neutral");
  const homeState = String(req.query.homeState || "");
  const round = Number(req.query.round || 6);
  const year = req.query.year ? Number(req.query.year) : null;
  const margin = Math.max(0, Math.min(Number(req.query.margin || 20), 100));
  const search = String(req.query.search || "").trim();
  const limit = Math.max(1, Math.min(Number(req.query.limit || 150), 500));
  const maxBudget = req.query.maxBudget ? Number(req.query.maxBudget) : null;
  const familyIncome = String(req.query.familyIncome || "above_5l");

  if (!Number.isFinite(rank) || rank <= 0) {
    return res.status(400).json({ error: "Valid JEE rank is required." });
  }
  if (!INSTITUTE_TYPES.includes(instituteType)) {
    return res.status(400).json({ error: "Valid institute type is required." });
  }
  if (instituteType === "NIT" && !homeState) {
    return res.status(400).json({ error: "Home State is required for NIT prediction." });
  }
  const seatType = seatTypeFromInput(category, pwd);
  if (!seatType) return res.status(400).json({ error: "Valid category/PwD combination is required." });
  if (!GENDERS.includes(gender)) return res.status(400).json({ error: "Valid gender is required." });

  const where = [
    "institute_type = @instituteType",
    "seat_type = @seatType",
    "gender = @gender",
    "closing_rank >= @minClosingRank"
  ];
  const params = {
    instituteType,
    seatType,
    gender,
    round,
    minClosingRank: rank,
    maxClosingRank: Math.round(rank * (1 + margin / 100)),
    year,
    search: `%${search}%`
  };

  if (year) where.push("year = @year");
  if (search) where.push("(institute LIKE @search OR branch LIKE @search)");

  if (instituteType === "NIT") {
    where.push("quota IN ('HS', 'OS')");
  } else {
    where.push("quota = 'AI'");
  }

  const rows = db.prepare(`
    SELECT *
    FROM cutoffs
    WHERE ${where.join(" AND ")}
      AND round BETWEEN 1 AND @round
      AND closing_rank <= @maxClosingRank
    ORDER BY round ASC, closing_rank ASC
  `).all(params);

  const grouped = new Map();

  rows
    .filter((row) => instituteType !== "NIT" || row.quota === quotaForRow("NIT", homeState, row.institute_state))
    .forEach((row) => {
      const key = [
        row.institute,
        row.branch,
        row.quota,
        row.seat_type,
        row.gender,
        row.year ?? "all"
      ].join("||");
      const roundCutoff = {
        round: row.round,
        closingRank: row.closing_rank,
        openingRank: row.opening_rank
      };

      if (!grouped.has(key)) {
        grouped.set(key, {
          id: row.id,
          institute: row.institute,
          branch: row.branch,
          instituteType: row.institute_type,
          instituteState: row.institute_state,
          quota: row.quota,
          seatType: row.seat_type,
          gender: row.gender,
          openingRank: row.opening_rank,
          closingRank: row.closing_rank,
          expectedRound: row.round,
          round: row.round,
          targetRound: round,
          year: row.year,
          rankGap: row.closing_rank - rank,
          band: eligibilityBand(rank, row.closing_rank),
          roundCutoffs: [roundCutoff]
        });
        return;
      }

      const existing = grouped.get(key);
      const existingRound = existing.roundCutoffs.find((cutoff) => cutoff.round === row.round);
      if (!existingRound) {
        existing.roundCutoffs.push(roundCutoff);
      } else if (row.closing_rank < existingRound.closingRank) {
        existingRound.closingRank = row.closing_rank;
        existingRound.openingRank = row.opening_rank;
      }
    });

  const processed = [];
  for (const item of grouped.values()) {
    const feeDetails = calculateSemesterFee(
      item.institute,
      item.instituteType,
      category,
      pwd,
      familyIncome
    );

    if (maxBudget !== null && !isNaN(maxBudget) && feeDetails.tuitionFee > maxBudget) {
      continue;
    }

    processed.push({
      ...item,
      feeDetails,
      roundCutoffs: item.roundCutoffs.sort((a, b) => a.round - b.round)
    });
  }

  const filtered = processed
    .sort((a, b) => a.expectedRound - b.expectedRound || a.closingRank - b.closingRank)
    .slice(0, limit);

  // --- AI SCORING BRIDGE ---
  try {
    console.log(`🧠 Sending ${filtered.length} colleges to AI for probability scoring...`);

    // 1. Send only the 5 fields Pydantic needs — keeps the payload lean and avoids
    //    Pydantic validation errors from extra JS-only fields like roundCutoffs, id, etc.
    const payloadColleges = filtered.map((college) => ({
      institute: college.institute,
      branch:    college.branch,
      quota:     college.quota,
      Category:  college.seatType,  // Python model was trained with field name 'Category'
      gender:    college.gender
    }));

    // 2. Call the FastAPI microservice
    const mlResponse = await fetch("http://127.0.0.1:8000/ml/score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_rank: rank, colleges: payloadColleges })
    });

    if (!mlResponse.ok) {
      throw new Error(`AI server returned status: ${mlResponse.status}`);
    }

    const aiData = await mlResponse.json();

    // 3. Merge ONLY ai_confidence back onto the original full objects.
    //    Pydantic strips everything except its 5 declared fields, so we must
    //    never use aiData.scored_results as the results — only pull the score from it.
    const enrichedResults = filtered.map((college, i) => ({
      ...college,
      ai_confidence: aiData.scored_results[i]?.ai_confidence ?? undefined
    }));

    res.json({
      query: { rank, instituteType, category, pwd, seatType, gender, homeState, round, year, margin, maxBudget, familyIncome },
      count: enrichedResults.length,
      results: enrichedResults
    });

  } catch (error) {
    console.error("⚠️ AI Microservice failed. Falling back to standard pure-SQL results:", error.message);
    if (error.cause) {
      console.error("Fetch failure cause:", error.cause);
    }

    // --- FALLBACK: If Python is offline, the app still works perfectly ---
    res.json({
      query: { rank, instituteType, category, pwd, seatType, gender, homeState, round, year, margin, maxBudget, familyIncome },
      count: filtered.length,
      results: filtered
    });
  }
});

app.use(express.static(path.join(root, "dist")));
app.get("*", (_req, res) => {
  res.sendFile(path.join(root, "dist", "index.html"));
});

app.listen(port, () => {
  console.log(`JEE Main / JoSAA predictor API running on http://localhost:${port}`);
});
