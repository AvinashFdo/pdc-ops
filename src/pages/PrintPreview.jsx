import { useState, useEffect } from "react";
import axios from "axios";
import { API_URL } from "../auth/authConfig";
import { YEARS } from "../constants/years";

function getInitialYear() {
  const saved = Number(localStorage.getItem("pdc-selected-year"));
  if (YEARS.includes(saved)) return saved;
  const current = new Date().getFullYear();
  return YEARS.includes(current) ? current : 2026;
}

const SEMESTERS = [
  { label: "Autumn", start: 1,  end: 17, semNum: 1 },
  { label: "Spring", start: 18, end: 34, semNum: 2 },
  { label: "Summer", start: 35, end: 51, semNum: 3 },
  { label: "Year Close", start: 52, end: 52, semNum: null },
];

const PHASE_COLORS = { P: "#C2622D", D: "#2E6FA3", C: "#3A7D5B" };
const PHASE_LABELS = { P: "Plan",    D: "Deliver", C: "Close"   };

export default function PrintPreview({ onBack }) {
  const [year, setYear] = useState(getInitialYear);
  // results are tagged with the year they were fetched for; a mismatch means "still loading"
  const [loaded, setLoaded] = useState(null);       // { year, tasks }
  const [failed, setFailed] = useState(null);       // { year, message }

  const allTasks = loaded && loaded.year === year ? loaded.tasks : null;
  const loadError = failed && failed.year === year ? failed.message : null;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `PDC Operations Manual ${year}`;
    return () => { document.title = previousTitle; };
  }, [year]);

  useEffect(() => {
    let cancelled = false;
    async function fetchAll() {
      const result = {};
      const weeks = Array.from({ length: 52 }, (_, i) => i + 1);
      const BATCH = 10;
      try {
        for (let i = 0; i < weeks.length; i += BATCH) {
          await Promise.all(
            weeks.slice(i, i + BATCH).map(async w => {
              try {
                const { data } = await axios.get(`${API_URL}/tasks`, { params: { weekNumber: w, year } });
                const arr = Array.isArray(data) ? data : [];
                result[w] = {
                  P: arr.filter(t => t.phase === "P"),
                  D: arr.filter(t => t.phase === "D"),
                  C: arr.filter(t => t.phase === "C"),
                };
              } catch {
                result[w] = { P: [], D: [], C: [] };
              }
            })
          );
        }
        if (!cancelled) setLoaded({ year, tasks: result });
      } catch {
        if (!cancelled) setFailed({ year, message: "Failed to load tasks. Please try again." });
      }
    }
    fetchAll();
    return () => { cancelled = true; };
  }, [year]);

  // ── error ────────────────────────────────────────────────────────────────────
  if (loadError) {
    return (
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        minHeight: "calc(100vh - 56px)", background: "#F1F5F9",
        fontFamily: "'Segoe UI', system-ui, sans-serif",
      }}>
        <div style={{ textAlign: "center", color: "#DC2626" }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>⚠️</div>
          <div style={{ fontSize: 14 }}>{loadError}</div>
          <button
            onClick={onBack}
            style={{
              marginTop: 16, padding: "8px 20px",
              background: "#0C4A6E", color: "#fff",
              border: "none", borderRadius: 8,
              fontSize: 14, cursor: "pointer", fontFamily: "inherit",
            }}
          >
            ← Back
          </button>
        </div>
      </div>
    );
  }

  // ── loading ──────────────────────────────────────────────────────────────────
  if (!allTasks) {
    return (
      <div style={{
        display: "flex", flexDirection: "column", alignItems: "center",
        justifyContent: "center", minHeight: "calc(100vh - 56px)",
        background: "#F1F5F9", gap: 14, color: "#64748B", fontSize: 14,
        fontFamily: "'Segoe UI', system-ui, sans-serif",
      }}>
        <style>{`@keyframes pdc-spin { to { transform: rotate(360deg) } }`}</style>
        <div style={{
          width: 28, height: 28, borderRadius: "50%",
          border: "3px solid #CBD5E1", borderTopColor: "#0C4A6E",
          animation: "pdc-spin 0.75s linear infinite",
        }} />
        Loading all weeks…
      </div>
    );
  }

  // ── full render ──────────────────────────────────────────────────────────────
  return (
    <div style={{ background: "#F1F5F9", minHeight: "calc(100vh - 56px)" }}>
      <style>{`
        @media print {
          .pdc-print-hide { display: none !important; }
          body { font-size: 11px; }
          .pdc-task-entry { font-size: 11px !important; }
          .pdc-week-block { page-break-inside: avoid; }
          .pdc-sem-header { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .pdc-phase-header { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      <div style={{
        maxWidth: 960,
        margin: "0 auto",
        padding: "28px 32px",
        fontFamily: "'Segoe UI', system-ui, sans-serif",
      }}>

        {/* ── page header ──────────────────────────────────────────────────── */}
        <div style={{
          display: "flex", alignItems: "flex-start",
          justifyContent: "space-between",
          marginBottom: "2rem", flexWrap: "wrap", gap: "1rem",
        }}>
          <div>
            <h1 style={{ fontSize: "1.75rem", fontWeight: 800, color: "#0F2850", margin: "0 0 0.3rem" }}>
              PDC Operations Manual {year}
            </h1>
            <p style={{ fontSize: "0.8rem", color: "#64748B", margin: 0, fontWeight: 500, letterSpacing: "0.04em" }}>
              PREPARE · DELIVER · CLOSE - Academic Operations Team
            </p>
          </div>
          <div className="pdc-print-hide" style={{ display: "flex", gap: "0.625rem", flexShrink: 0, alignItems: "center" }}>
            <select
              value={year}
              onChange={e => setYear(Number(e.target.value))}
              aria-label="Year"
              style={{
                background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, color: "#1E293B",
                padding: "6px 10px", fontSize: 14, fontWeight: 600,
                cursor: "pointer", fontFamily: "inherit", outline: "none",
              }}
            >
              {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <button
              onClick={onBack}
              style={{
                padding: "0.5rem 1rem",
                background: "#F1F5F9", color: "#475569",
                border: "1px solid #E2E8F0", borderRadius: 8,
                fontSize: "0.875rem", fontWeight: 500,
                cursor: "pointer", fontFamily: "inherit",
              }}
            >
              ← Back
            </button>
            <button
              onClick={() => window.print()}
              style={{
                padding: "0.5rem 1.25rem",
                background: "#0C4A6E", color: "#fff",
                border: "none", borderRadius: 8,
                fontSize: "0.875rem", fontWeight: 600,
                cursor: "pointer", fontFamily: "inherit",
              }}
            >
              🖨 Print / Export PDF
            </button>
          </div>
        </div>

        {/* ── semester blocks ───────────────────────────────────────────────── */}
        {SEMESTERS.map(sem => {
          const weeksInSem = Array.from({ length: sem.end - sem.start + 1 }, (_, i) => sem.start + i);
          const weeksWithTasks = weeksInSem.filter(w => {
            const d = allTasks[w];
            return d && (d.P.length > 0 || d.D.length > 0 || d.C.length > 0);
          }).length;

          return (
            <div key={sem.label} style={{ marginBottom: "2.5rem" }}>
              {/* semester header */}
              <div
                className="pdc-sem-header"
                style={{
                  background: "#0C4A6E", color: "#fff",
                  padding: "0.625rem 1rem", borderRadius: "6px 6px 0 0",
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                }}
              >
                <span style={{ fontSize: "0.95rem", fontWeight: 700 }}>{sem.label}</span>
                <span style={{ fontSize: "0.75rem", opacity: 0.8 }}>
                  {weeksWithTasks} / {weeksInSem.length} weeks with tasks
                </span>
              </div>

              {/* week rows */}
              <div style={{
                border: "1px solid #CBD5E1", borderTop: "none",
                borderRadius: "0 0 6px 6px", overflow: "hidden",
                background: "#fff",
              }}>
                {weeksInSem.map((week, idx) => {
                  const d = allTasks[week] || { P: [], D: [], C: [] };
                  const hasTasks = d.P.length > 0 || d.D.length > 0 || d.C.length > 0;

                  const weekLabel = sem.semNum !== null
                    ? `Week ${week} - ${sem.label}, Week ${week - sem.start + 1}`
                    : `Week ${week} - Year Close`;

                  if (!hasTasks) {
                    return (
                      <div
                        key={week}
                        style={{
                          borderTop: idx === 0 ? "none" : "1px solid #F1F5F9",
                          padding: "0.3rem 1rem",
                          display: "flex", alignItems: "center", gap: "0.75rem",
                        }}
                      >
                        <span style={{ fontSize: "0.7rem", color: "#CBD5E1", fontWeight: 500, whiteSpace: "nowrap" }}>
                          {weekLabel}
                        </span>
                        <div style={{ flex: 1, height: 1, background: "#F1F5F9" }} />
                      </div>
                    );
                  }

                  return (
                    <div
                      key={week}
                      className="pdc-week-block"
                      style={{
                        borderTop: idx === 0 ? "none" : "1px solid #E2E8F0",
                        padding: "0.875rem 1rem",
                        pageBreakInside: "avoid",
                      }}
                    >
                      <div style={{
                        fontSize: "0.8rem", fontWeight: 700, color: "#1E293B",
                        marginBottom: "0.5rem",
                      }}>
                        {weekLabel}
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.5rem" }}>
                        {["P", "D", "C"].map(phase => (
                          <div key={phase}>
                            <div
                              className="pdc-phase-header"
                              style={{
                                background: PHASE_COLORS[phase], color: "#fff",
                                padding: "0.25rem 0.6rem",
                                fontSize: "0.7rem", fontWeight: 700,
                                borderRadius: "4px 4px 0 0",
                              }}
                            >
                              {phase} - {PHASE_LABELS[phase]}
                            </div>
                            <div style={{
                              border: `1px solid ${PHASE_COLORS[phase]}44`,
                              borderTop: "none",
                              padding: "0.4rem 0.6rem",
                              minHeight: "2rem",
                              borderRadius: "0 0 4px 4px",
                              background: "#fff",
                            }}>
                              {d[phase].length === 0 ? (
                                <span style={{ color: "#CBD5E1", fontSize: "0.78rem" }}>-</span>
                              ) : (
                                d[phase].map(t => (
                                  <div
                                    key={t.id}
                                    className="pdc-task-entry"
                                    style={{ fontSize: "0.78rem", color: "#1E293B", lineHeight: 1.55, marginBottom: "0.1rem" }}
                                  >
                                    · {t.title}{" "}
                                    <span style={{ color: "#94A3B8", fontSize: "0.7rem" }}>- {t.status}</span>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        <div style={{ textAlign: "center", padding: "0.75rem", color: "#CBD5E1", fontSize: "0.7rem" }}>
          PDC Operations Manual {year} - NEXT Education Group
        </div>

      </div>
    </div>
  );
}
