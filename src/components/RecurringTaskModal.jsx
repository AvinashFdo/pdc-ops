import { useState } from "react";
import axios from "axios";
import { API_URL } from "../auth/authConfig";
import { useIsMobile } from "../hooks/useIsMobile";

const PHASES = [
  { key: "P", label: "Plan",    color: "#C2622D" },
  { key: "D", label: "Deliver", color: "#2E6FA3" },
  { key: "C", label: "Close",   color: "#3A7D5B" },
];

const SEM_OFFSETS = [0, 17, 34];
const SEM_LABELS  = ["Autumn", "Spring", "Summer"];

export default function RecurringTaskModal({ currentUser, year, onClose, onComplete }) {
  const [title, setTitle]             = useState("");
  const [description, setDescription] = useState("");
  const [phases, setPhases]           = useState({ P: false, D: false, C: false });
  const [fromWeek, setFromWeek]       = useState(1);
  const [toWeek, setToWeek]           = useState(17);
  const [semesters, setSemesters]     = useState([false, false, false]);
  const [errors, setErrors]           = useState({});
  const [creating, setCreating]       = useState(false);
  const [progress, setProgress]       = useState(null); // { done, total }
  const [submitError, setSubmitError] = useState(null);

  const isMobile = useIsMobile();

  const selectedSemCount   = semesters.filter(Boolean).length;
  const selectedPhaseCount = Object.values(phases).filter(Boolean).length;
  const weekCount          = fromWeek <= toWeek ? toWeek - fromWeek + 1 : 0;
  const totalTasks         = weekCount * selectedSemCount * selectedPhaseCount;

  function toggleSemester(idx) {
    setSemesters(prev => {
      const next = [...prev];
      next[idx] = !next[idx];
      return next;
    });
    setErrors(e => ({ ...e, semesters: undefined }));
  }

  function validate() {
    const e = {};
    if (!title.trim())                          e.title    = "Title is required.";
    if (fromWeek > toWeek)                      e.weekRange = "From Week must be ≤ To Week.";
    if (!semesters.some(Boolean))               e.semesters = "Select at least one semester.";
    if (!Object.values(phases).some(Boolean))   e.phases    = "Select at least one phase.";
    return e;
  }

  async function handleSubmit(ev) {
    ev.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setSubmitError(null);
    setCreating(true);

    // Build flat list of all tasks to POST
    const tasks = [];
    const selectedPhases = PHASES.filter(p => phases[p.key]);
    for (const p of selectedPhases) {
      for (let si = 0; si < 3; si++) {
        if (!semesters[si]) continue;
        for (let w = fromWeek; w <= toWeek; w++) {
          tasks.push({ weekNumber: w + SEM_OFFSETS[si], phase: p.key });
        }
      }
    }

    const total = tasks.length;
    setProgress({ done: 0, total });

    const affectedWeeks = [...new Set(tasks.map(t => t.weekNumber))];
    const taskYear = Number(year);

    const BATCH = 5;
    try {
      for (let i = 0; i < tasks.length; i += BATCH) {
        await Promise.all(
          tasks.slice(i, i + BATCH).map(t =>
            axios.post(`${API_URL}/tasks`, {
              weekNumber:  t.weekNumber,
              year:        taskYear,
              phase:       t.phase,
              title:       title.trim(),
              description: description.trim(),
              assignees:   [],
              dueDate:     "",
              createdBy:   currentUser,
              silent:      true,
            })
          )
        );
        setProgress({ done: Math.min(i + BATCH, total), total });
      }
      onComplete(affectedWeeks);
      onClose();
    } catch (err) {
      console.error("Recurring task creation failed:", err);
      setSubmitError("Some tasks failed to create. Please try again.");
      setCreating(false);
      setProgress(null);
    }
  }

  return (
    <div
      onClick={e => { if (e.target === e.currentTarget && !creating) onClose(); }}
      style={{
        position: "fixed", inset: 0,
        background: "rgba(15, 23, 42, 0.5)",
        display: "flex", alignItems: "center", justifyContent: "center",
        zIndex: 1000,
        padding: isMobile ? 0 : "1rem",
      }}
    >
      <div style={{
        background: "#fff",
        borderRadius: isMobile ? 0 : "0.875rem",
        boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
        width: "100%",
        maxWidth: isMobile ? "100%" : "520px",
        maxHeight: isMobile ? "100%" : "90vh",
        height: isMobile ? "100%" : "auto",
        display: "flex",
        flexDirection: "column",
        fontFamily: "'Segoe UI', system-ui, sans-serif",
        overflow: "hidden",
      }}>

        {/* header */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "1.25rem 1.5rem", borderBottom: "1px solid #E2E8F0", flexShrink: 0,
        }}>
          <h2 style={{ fontSize: "1rem", fontWeight: 700, color: "#0C4A6E", margin: 0 }}>
            🔁 Recurring Tasks · {year}
          </h2>
          <button
            onClick={onClose}
            disabled={creating}
            style={{
              background: "none", border: "none",
              cursor: creating ? "not-allowed" : "pointer",
              color: "#94A3B8", fontSize: "1.25rem", lineHeight: 1,
              padding: "0.25rem", borderRadius: "0.375rem",
            }}
            aria-label="Close"
          >✕</button>
        </div>

        {/* body */}
        <form
          onSubmit={handleSubmit}
          noValidate
          style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}
        >
          <div style={{
            padding: "1.5rem", overflowY: "auto", flex: 1,
            display: "flex", flexDirection: "column", gap: "1.25rem",
          }}>

            {/* title */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
              <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#475569" }}>
                Task Title<span style={{ color: "#DC2626", marginLeft: "0.1rem" }}>*</span>
              </label>
              <input
                placeholder="Task title"
                value={title}
                autoFocus
                onChange={e => {
                  setTitle(e.target.value);
                  setErrors(p => ({ ...p, title: undefined }));
                }}
                style={{
                  padding: "0.55rem 0.75rem",
                  border: `1px solid ${errors.title ? "#FCA5A5" : "#CBD5E1"}`,
                  background: errors.title ? "#FFF5F5" : "#fff",
                  borderRadius: "0.5rem", fontSize: isMobile ? "16px" : "0.875rem", color: "#1E293B",
                  width: "100%", boxSizing: "border-box", outline: "none", fontFamily: "inherit",
                }}
              />
              {errors.title && (
                <span style={{ fontSize: "0.78rem", color: "#DC2626" }}>{errors.title}</span>
              )}
            </div>

            {/* description */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
              <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#475569" }}>
                Description
              </label>
              <textarea
                placeholder="Optional - add context or instructions"
                value={description}
                onChange={e => setDescription(e.target.value)}
                style={{
                  padding: "0.55rem 0.75rem",
                  border: "1px solid #CBD5E1", borderRadius: "0.5rem",
                  fontSize: isMobile ? "16px" : "0.875rem", color: "#1E293B", background: "#fff",
                  width: "100%", boxSizing: "border-box", outline: "none",
                  resize: "vertical", minHeight: "80px", fontFamily: "inherit",
                }}
              />
            </div>

            {/* phase pills */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#475569" }}>Phase</label>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                {PHASES.map(p => {
                  const selected = phases[p.key];
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => {
                        setPhases(prev => ({ ...prev, [p.key]: !prev[p.key] }));
                        setErrors(e => ({ ...e, phases: undefined }));
                      }}
                      style={{
                        padding: "0.4rem 1rem",
                        borderRadius: "9999px",
                        border: `1.5px solid ${p.color}`,
                        background: selected ? p.color : "#fff",
                        color: selected ? "#fff" : p.color,
                        fontSize: "0.8rem", fontWeight: 600,
                        cursor: "pointer", fontFamily: "inherit",
                      }}
                    >
                      {p.key} - {p.label}
                    </button>
                  );
                })}
              </div>
              {errors.phases && (
                <span style={{ fontSize: "0.78rem", color: "#DC2626" }}>{errors.phases}</span>
              )}
            </div>

            {/* week range */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#475569" }}>
                Week Range
              </label>
              <div style={{ display: "flex", gap: "1rem" }}>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <span style={{ fontSize: "0.75rem", color: "#64748B" }}>From Week</span>
                  <input
                    type="number" min={1} max={17}
                    value={fromWeek}
                    onChange={e => {
                      setFromWeek(Number(e.target.value));
                      setErrors(p => ({ ...p, weekRange: undefined }));
                    }}
                    style={{
                      padding: "0.5rem 0.75rem",
                      border: `1px solid ${errors.weekRange ? "#FCA5A5" : "#CBD5E1"}`,
                      background: errors.weekRange ? "#FFF5F5" : "#fff",
                      borderRadius: "0.5rem", fontSize: isMobile ? "16px" : "0.875rem", color: "#1E293B",
                      width: "100%", boxSizing: "border-box", outline: "none", fontFamily: "inherit",
                    }}
                  />
                </div>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <span style={{ fontSize: "0.75rem", color: "#64748B" }}>To Week</span>
                  <input
                    type="number" min={1} max={17}
                    value={toWeek}
                    onChange={e => {
                      setToWeek(Number(e.target.value));
                      setErrors(p => ({ ...p, weekRange: undefined }));
                    }}
                    style={{
                      padding: "0.5rem 0.75rem",
                      border: `1px solid ${errors.weekRange ? "#FCA5A5" : "#CBD5E1"}`,
                      background: errors.weekRange ? "#FFF5F5" : "#fff",
                      borderRadius: "0.5rem", fontSize: isMobile ? "16px" : "0.875rem", color: "#1E293B",
                      width: "100%", boxSizing: "border-box", outline: "none", fontFamily: "inherit",
                    }}
                  />
                </div>
              </div>
              {errors.weekRange && (
                <span style={{ fontSize: "0.78rem", color: "#DC2626" }}>{errors.weekRange}</span>
              )}
            </div>

            {/* semesters */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#475569" }}>
                Semesters
              </label>
              <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap" }}>
                {SEM_LABELS.map((label, idx) => (
                  <label
                    key={label}
                    style={{
                      display: "flex", alignItems: "center", gap: "0.4rem",
                      cursor: "pointer", fontSize: "0.875rem", color: "#1E293B", userSelect: "none",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={semesters[idx]}
                      onChange={() => toggleSemester(idx)}
                      style={{ width: "1rem", height: "1rem", cursor: "pointer", accentColor: "#0C4A6E" }}
                    />
                    {label}
                  </label>
                ))}
              </div>
              {errors.semesters && (
                <span style={{ fontSize: "0.78rem", color: "#DC2626" }}>{errors.semesters}</span>
              )}
            </div>

            {/* live preview */}
            <div style={{
              background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 8,
              padding: "0.875rem 1rem",
            }}>
              <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#0C4A6E" }}>
                📋 {totalTasks} task{totalTasks !== 1 ? "s" : ""} will be created in {year}
              </div>
              <div style={{ fontSize: "0.8rem", color: "#64748B", marginTop: "0.3rem" }}>
                {weekCount} week{weekCount !== 1 ? "s" : ""} · {selectedSemCount} semester{selectedSemCount !== 1 ? "s" : ""} · {selectedPhaseCount} phase{selectedPhaseCount !== 1 ? "s" : ""}
              </div>
            </div>

            {/* submit error */}
            {submitError && (
              <div style={{
                padding: "0.75rem 1rem",
                background: "#FEF2F2", border: "1px solid #FECACA",
                borderRadius: "0.5rem", color: "#DC2626", fontSize: "0.8rem",
              }}>
                {submitError}
              </div>
            )}

          </div>

          {/* footer */}
          <div style={{
            display: "flex", justifyContent: "flex-end", gap: "0.625rem",
            padding: "1rem 1.5rem", borderTop: "1px solid #E2E8F0", flexShrink: 0,
          }}>
            <button
              type="button"
              onClick={onClose}
              disabled={creating}
              style={{
                padding: "0.55rem 1.25rem",
                background: "#F1F5F9", color: "#64748B",
                border: "1px solid #E2E8F0", borderRadius: "0.5rem",
                fontSize: "0.875rem", fontWeight: 500,
                cursor: creating ? "not-allowed" : "pointer",
                fontFamily: "inherit",
                opacity: creating ? 0.65 : 1,
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              style={{
                padding: "0.55rem 1.25rem",
                background: "#0C4A6E", color: "#fff",
                border: "none", borderRadius: "0.5rem",
                fontSize: "0.875rem", fontWeight: 600,
                cursor: creating ? "not-allowed" : "pointer",
                fontFamily: "inherit",
                opacity: creating ? 0.65 : 1,
                minWidth: "10rem",
              }}
            >
              {progress
                ? `Creating ${progress.done} of ${progress.total}…`
                : "Create Tasks"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
