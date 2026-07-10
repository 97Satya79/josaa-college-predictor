import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  detectInstituteType,
  detectState,
  normalizeGender,
  normalizeSeatType
} from "../server/normalizers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const source = process.argv[2] || path.join(root, "josaa_database_v3.json");
const dbPath = process.env.JOSAA_DB || path.join(root, "data", "josaa.sqlite");

if (!fs.existsSync(source)) {
  throw new Error(`Source JSON not found: ${source}`);
}

fs.mkdirSync(path.dirname(dbPath), { recursive: true });
if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);

console.log(`Reading ${source}`);
const rows = JSON.parse(fs.readFileSync(source, "utf8"));
console.log(`Importing ${rows.length.toLocaleString("en-IN")} cutoff rows`);

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("synchronous = NORMAL");

db.exec(`
  CREATE TABLE cutoffs (
    id INTEGER PRIMARY KEY,
    institute TEXT NOT NULL,
    branch TEXT NOT NULL,
    institute_type TEXT NOT NULL,
    institute_state TEXT NOT NULL,
    quota TEXT NOT NULL,
    seat_type TEXT NOT NULL,
    gender TEXT NOT NULL,
    opening_rank INTEGER,
    closing_rank INTEGER NOT NULL,
    round INTEGER NOT NULL,
    year INTEGER
  );

  CREATE INDEX idx_predict ON cutoffs (
    institute_type, quota, seat_type, gender, round, year, closing_rank
  );
  CREATE INDEX idx_institute ON cutoffs (institute);
  CREATE INDEX idx_branch ON cutoffs (branch);
`);

const insert = db.prepare(`
  INSERT INTO cutoffs (
    institute, branch, institute_type, institute_state, quota, seat_type,
    gender, opening_rank, closing_rank, round, year
  ) VALUES (
    @institute, @branch, @instituteType, @instituteState, @quota, @seatType,
    @gender, @openingRank, @closingRank, @round, @year
  )
`);

const trx = db.transaction((items) => {
  for (const row of items) {
    const institute = row.Institute;
    const branch = row["Academic Program Name"] || row.Branch;
    const closingRank = Number(row["Closing Rank"]);
    const round = Number(row.Round);
    if (!institute || !branch || !Number.isFinite(closingRank) || !Number.isFinite(round)) continue;

    insert.run({
      institute,
      branch,
      instituteType: detectInstituteType(institute),
      instituteState: detectState(institute),
      quota: String(row.Quota || "AI").trim(),
      seatType: normalizeSeatType(row["Seat Type"] || row.Category),
      gender: normalizeGender(row.Gender),
      openingRank: Number.isFinite(Number(row["Opening Rank"])) ? Number(row["Opening Rank"]) : null,
      closingRank,
      round,
      year: Number.isFinite(Number(row.Year)) ? Number(row.Year) : null
    });
  }
});

for (let i = 0; i < rows.length; i += 5000) {
  trx(rows.slice(i, i + 5000));
}

const meta = {
  imported_at: new Date().toISOString(),
  source_file: path.basename(source),
  source_rows: rows.length,
  year_present: rows.some((row) => row.Year !== undefined),
  opening_rank_present: rows.some((row) => row["Opening Rank"] !== undefined)
};

db.exec("CREATE TABLE import_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
const putMeta = db.prepare("INSERT INTO import_meta (key, value) VALUES (?, ?)");
for (const [key, value] of Object.entries(meta)) {
  putMeta.run(key, JSON.stringify(value));
}

const stats = db.prepare(`
  SELECT institute_type AS type, COUNT(*) AS rows, COUNT(DISTINCT institute) AS institutes
  FROM cutoffs
  GROUP BY institute_type
  ORDER BY type
`).all();

console.table(stats);
console.log(`SQLite database created at ${dbPath}`);
