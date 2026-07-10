import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Building2, Filter, GraduationCap, Loader2, MapPin, Search, SlidersHorizontal } from "lucide-react";
import "./styles.css";

const defaults = {
  rank: "",
  instituteType: "NIT",
  category: "OPEN",
  pwd: "No",
  gender: "Neutral",
  homeState: "",
  round: 6,
  year: "",
  margin: 20,
  search: "",
  maxBudget: "",
  familyIncome: "above_5l"
};

function App() {
  const [options, setOptions] = useState(null);
  const [stats, setStats] = useState(null);
  const [form, setForm] = useState(defaults);
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([fetch("/api/options").then((res) => res.json()), fetch("/api/stats").then((res) => res.json())])
      .then(([optionPayload, statPayload]) => {
        setOptions(optionPayload);
        setStats(statPayload);
        setForm((current) => ({
          ...current,
          homeState: optionPayload.states?.includes("Andhra Pradesh") ? "Andhra Pradesh" : optionPayload.states?.[0] || ""
        }));
      })
      .catch(() => setError("Could not load predictor metadata. Run the import script and start the API."));
  }, []);

  const selectedSeatType = useMemo(() => {
    return form.pwd === "Yes" ? `${form.category}-PwD` : form.category;
  }, [form.category, form.pwd]);

  const hasYearData = Boolean(options?.years?.length);

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === "instituteType" && value !== "NIT" ? { homeState: "" } : {})
    }));
  }

  async function predict(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setPrediction(null);

    const params = new URLSearchParams();
    Object.entries(form).forEach(([key, value]) => {
      if (value !== "" && value !== null && value !== undefined) params.set(key, value);
    });

    try {
      const res = await fetch(`/api/predict?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Prediction failed.");
      setPrediction(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!options) {
    return (
      <main className="shell loading-shell">
        <Loader2 className="spin" />
        <span>Loading JoSAA predictor</span>
      </main>
    );
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">JEE Main / JoSAA MVP</p>
          <h1>College Predictor</h1>
        </div>
        <div className="meta-strip">
          <Metric label="Rows" value={stats?.total?.rows?.toLocaleString("en-IN") || "-"} />
          <Metric label="Institutes" value={stats?.total?.institutes || "-"} />
          <Metric label="Branches" value={stats?.total?.branches || "-"} />
        </div>
      </header>

      <section className="workspace">
        <form className="panel controls" onSubmit={predict}>
          <div className="panel-heading">
            <Filter size={18} />
            <h2>Filters</h2>
          </div>

          <label className="field rank-field">
            <span>JEE Main rank</span>
            <input
              type="number"
              min="1"
              inputMode="numeric"
              placeholder="e.g. 24500"
              value={form.rank}
              onChange={(event) => updateField("rank", event.target.value)}
              required
            />
          </label>

          <label className="field">
            <span>Institute type</span>
            <select value={form.instituteType} onChange={(event) => updateField("instituteType", event.target.value)}>
              {options.instituteTypes.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>

          {form.instituteType === "NIT" && (
            <label className="field">
              <span>Home State</span>
              <select value={form.homeState} onChange={(event) => updateField("homeState", event.target.value)} required>
                {options.states.map((state) => (
                  <option key={state}>{state}</option>
                ))}
              </select>
            </label>
          )}

          <div className="grid-two">
            <label className="field">
              <span>Category</span>
              <select value={form.category} onChange={(event) => updateField("category", event.target.value)}>
                {options.categories.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>PwD</span>
              <select value={form.pwd} onChange={(event) => updateField("pwd", event.target.value)}>
                {options.pwdOptions.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="field">
            <span>Gender</span>
            <div className="segmented">
              {options.genders.map((gender) => (
                <button
                  type="button"
                  key={gender}
                  className={form.gender === gender ? "active" : ""}
                  onClick={() => updateField("gender", gender)}
                >
                  {gender}
                </button>
              ))}
            </div>
          </label>

          <div className="grid-two">
            <label className="field">
              <span>Predict up to round</span>
              <select value={form.round} onChange={(event) => updateField("round", event.target.value)}>
                {options.rounds.map((round) => (
                  <option key={round} value={round}>
                    Round {round}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Year</span>
              <select value={form.year} onChange={(event) => updateField("year", event.target.value)} disabled={!hasYearData}>
                {!hasYearData && <option value="">All source rows</option>}
                {options.years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="form-divider">Affordability</div>

          <div className="grid-two">
            <label className="field">
              <span>Max Tuition Budget</span>
              <select value={form.maxBudget} onChange={(event) => updateField("maxBudget", event.target.value)}>
                <option value="">Any Budget</option>
                <option value="15000">₹15,000</option>
                <option value="30000">₹30,000</option>
                <option value="50000">₹50,000</option>
                <option value="75000">₹75,000</option>
                <option value="100000">₹1,00,000</option>
                <option value="125000">₹1,25,000</option>
                <option value="150000">₹1,50,000</option>
              </select>
            </label>

            <label className="field">
              <span>Family Income</span>
              <select value={form.familyIncome} onChange={(event) => updateField("familyIncome", event.target.value)}>
                <option value="below_1l">Below ₹1 Lakh</option>
                <option value="1l_5l">₹1 Lakh - ₹5 Lakhs</option>
                <option value="above_5l">Above ₹5 Lakhs</option>
              </select>
            </label>
          </div>

          {(form.instituteType === "IIT" || form.instituteType === "NIT") && (
            <div className="budget-tip">
              💡 SC/ST, PwD, and low-income students receive up to 100% or 66.7% tuition fee waiver at IITs and NITs. Cost is dynamically calculated.
            </div>
          )}

          <label className="field">
            <span>Search branch or institute</span>
            <div className="input-icon">
              <Search size={16} />
              <input
                type="search"
                placeholder="Computer Science, Trichy, IIIT..."
                value={form.search}
                onChange={(event) => updateField("search", event.target.value)}
              />
            </div>
          </label>

          <label className="field">
            <span>Prediction margin: {form.margin}%</span>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={form.margin}
              onChange={(event) => updateField("margin", event.target.value)}
            />
          </label>

          <div className="seat-chip">
            <SlidersHorizontal size={16} />
            Seat type used: <strong>{selectedSeatType}</strong>
          </div>

          <button className="primary" type="submit" disabled={loading}>
            {loading ? <Loader2 className="spin" size={18} /> : <GraduationCap size={18} />}
            Predict colleges
          </button>
        </form>

        <section className="results">
          {error && <div className="notice error">{error}</div>}
          {!error && !prediction && (
            <div className="empty-state">
              <Building2 size={42} />
              <h2>Enter a rank to see matching JoSAA options.</h2>
              <p>
                NIT predictions automatically use HS or OS by comparing your Home State with the detected institute state.
              </p>
            </div>
          )}

          {prediction && (
            <>
              <div className="result-summary">
                <div>
                  <p className="eyebrow">Matches found</p>
                  <h2>{prediction.count}</h2>
                </div>
                <div className="summary-tags">
                  <span>{prediction.query.instituteType}</span>
                  <span>{prediction.query.seatType}</span>
                  <span>{prediction.query.gender}</span>
                  <span>Up to Round {prediction.query.round}</span>
                  {prediction.query.maxBudget && (
                    <span>Budget ≤ ₹{Number(prediction.query.maxBudget).toLocaleString("en-IN")}/sem</span>
                  )}
                </div>
              </div>

              <div className="result-list">
                {prediction.results.map((item) => (
                  <article className="result-card" key={item.id}>
                    <div className="card-main">
                      <div className="card-badges">
                        <div className={`band ${item.band.toLowerCase()}`}>{item.band}</div>
                        <div className="round-pill">Expected by Round {item.expectedRound}</div>
                        {item.ai_confidence !== undefined && (
                          <div className={`ai-badge ${
                            item.ai_confidence > 80 ? "ai-high" :
                            item.ai_confidence > 40 ? "ai-mid" : "ai-low"
                          }`}>
                            🤖 {item.ai_confidence}% AI Match
                          </div>
                        )}
                      </div>
                      <h3>{item.branch}</h3>
                      <p>{item.institute}</p>
                      <div className="card-meta">
                        <span>
                          <MapPin size={14} />
                          {item.instituteState}
                        </span>
                        <span>{item.quota}</span>
                        <span>{item.seatType}</span>
                        <span>{item.gender}</span>
                      </div>

                      {item.feeDetails && (
                        <div className="fee-info">
                          <span className="fee-amount">
                            {item.feeDetails.waiverApplied ? (
                              <>
                                <span className="fee-original">₹{item.feeDetails.originalTuitionFee.toLocaleString("en-IN")}</span>
                                <strong className="fee-net">₹{item.feeDetails.tuitionFee.toLocaleString("en-IN")}</strong>
                              </>
                            ) : (
                              <strong className="fee-net">₹{item.feeDetails.tuitionFee.toLocaleString("en-IN")}</strong>
                            )}
                            <span className="fee-period"> / sem tuition</span>
                          </span>
                          {item.feeDetails.waiverApplied && (
                            <span className="fee-waiver-badge" title={item.feeDetails.waiverReason}>
                              🛡️ Waiver Applied
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="rank-box">
                      <span>Closing rank</span>
                      <strong>{item.closingRank.toLocaleString("en-IN")}</strong>
                      <small>Gap +{item.rankGap.toLocaleString("en-IN")}</small>
                      {item.roundCutoffs?.length > 1 && (
                        <div className="cutoff-mini">
                          {item.roundCutoffs.slice(0, 4).map((cutoff) => (
                            <span key={cutoff.round}>
                              R{cutoff.round}: {cutoff.closingRank.toLocaleString("en-IN")}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>

              {prediction.count === 0 && (
                <div className="notice">
                  No rows matched within the selected margin. Increase the margin, change round, or broaden the search.
                </div>
              )}
            </>
          )}
        </section>
      </section>
    </main>
  );
}

function Metric({ label, value }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
