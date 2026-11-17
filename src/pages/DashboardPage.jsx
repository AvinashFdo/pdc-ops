import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { API_URL } from "../auth/authConfig";
import { useIsMobile } from "../hooks/useIsMobile";
import TaskDetailModal from "../components/TaskDetailModal";
import { YEARS } from "../constants/years";

// ── constants ──────────────────────────────────────────────────────────────────
const TOTAL_WEEKS = 52;

const SEMESTERS = [
  { key: "s1", label: "Autumn", start: 1,  end: 17 },
  { key: "s2", label: "Spring", start: 18, end: 34 },
  { key: "s3", label: "Summer", start: 35, end: 51 },
  { key: "yc", label: "Year Close", start: 52, end: 52 },
];

const PHASE_COLORS = { P: "#C2622D", D: "#2E6FA3", C: "#3A7D5B" };
const PHASE_LABELS = { P: "Plan", D: "Deliver", C: "Close" };
const PHASE_BG = { P: "#FCE7D6", D: "#DCEBFA", C: "#DCF1E3" };

const STATUS_CONFIG = {
  "Not Started": { bg: "#E5EAF1", color: "#64748B" },
  "In Progress": { bg: "#DCEBFA", color: "#2E6FA3" },
  "Completed":   { bg: "#DCF1E3", color: "#3A7D5B" },
};

const ALL_STATUSES = ["Not Started", "In Progress", "Completed"];

// ── helpers ───────────────────────────────────────────────────────────────────
function semesterOf(week) {
  return SEMESTERS.find(s => week >= s.start && week <= s.end) || SEMESTERS[0];
}

function weekLabel(week) {
  const sem = semesterOf(week);
  if (sem.start === sem.end) return `Wk ${week}`;
  return `Wk ${week - sem.start + 1}`;
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  const d = String(dateStr).includes("T")
    ? new Date(dateStr)
    : new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// ── styles ────────────────────────────────────────────────────────────────────
const S = {
  page: {
    padding: "2rem",
    background: "#F1F5F9",
    minHeight: "100vh",
    fontFamily: "'Segoe UI', system-ui, sans-serif",
  },
  pageTitle: { fontSize: "1.5rem", fontWeight: 700, color: "#0C4A6E", margin: "0 0 0.25rem" },
  pageSubtitle: { fontSize: "0.875rem", color: "#64748B", margin: 0 },
  filtersBar: {
    display: "flex",
    gap: "0.875rem",
    background: "#fff",
    borderRadius: "0.75rem",
    boxShadow: "0 1px 4px rgba(0,0,0,0.07)",
    padding: "1rem 1.25rem",
    marginTop: "1.5rem",
  },
  formGroup: { display: "flex", flexDirection: "column", gap: "0.35rem", flex: 1, minWidth: 0 },
  label: { fontSize: "0.78rem", fontWeight: 600, color: "#475569" },
  select: {
    padding: "0.5rem 0.7rem",
    border: "1px solid #CBD5E1",
    borderRadius: "0.5rem",
    fontSize: "0.875rem",
    color: "#1E293B",
    background: "#fff",
    width: "100%",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  summaryBar: {
    marginTop: "1rem",
    padding: "0.75rem 1.25rem",
    background: "#fff",
    borderRadius: "0.75rem",
    boxShadow: "0 1px 4px rgba(0,0,0,0.07)",
    fontSize: "0.85rem",
    color: "#475569",
    fontWeight: 500,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
  },
  clearFiltersBtn: {
    fontSize: 12,
    color: "#0C4A6E",
    cursor: "pointer",
    background: "none",
    border: "none",
    textDecoration: "underline",
    padding: 0,
    flexShrink: 0,
    fontFamily: "inherit",
  },
  personSearchWrap: { position: "relative" },
  personInputWrap: { position: "relative", display: "flex", alignItems: "center" },
  personClearBtn: {
    position: "absolute",
    right: "0.6rem",
    background: "none",
    border: "none",
    cursor: "pointer",
    color: "#94A3B8",
    fontSize: "0.9rem",
    padding: "0.1rem",
    lineHeight: 1,
  },
  personDropdown: {
    position: "absolute",
    top: "calc(100% + 4px)",
    left: 0,
    right: 0,
    background: "#fff",
    border: "1px solid #E2E8F0",
    borderRadius: "0.5rem",
    boxShadow: "0 8px 24px rgba(0,0,0,0.1)",
    maxHeight: "220px",
    overflowY: "auto",
    zIndex: 20,
  },
  personOption: {
    padding: "0.5rem 0.75rem",
    cursor: "pointer",
    borderBottom: "1px solid #F1F5F9",
  },
  personOptionName: { fontSize: "0.85rem", fontWeight: 500, color: "#1E293B" },
  personOptionEmail: { fontSize: "0.72rem", color: "#94A3B8" },
  personNoResults: { padding: "0.6rem 0.75rem", fontSize: "0.8rem", color: "#94A3B8" },
  emptyState: {
    marginTop: "2.5rem",
    textAlign: "center",
    color: "#94A3B8",
    fontSize: "0.95rem",
  },
  spinnerWrap: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.75rem",
    padding: "4rem 1rem",
    color: "#64748B",
    fontSize: "0.9rem",
  },
  semesterCard: {
    marginTop: "1.5rem",
    background: "#fff",
    borderRadius: "0.75rem",
    boxShadow: "0 1px 4px rgba(0,0,0,0.07)",
    overflow: "hidden",
  },
  semesterHeader: {
    background: "#0C4A6E",
    color: "#fff",
    padding: "0.75rem 1.25rem",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  },
  semesterTitle: { fontSize: "0.9rem", fontWeight: 700, margin: 0 },
  semesterCount: {
    fontSize: "0.75rem",
    fontWeight: 600,
    background: "rgba(255,255,255,0.15)",
    borderRadius: "9999px",
    padding: "0.15rem 0.65rem",
  },
  tableHead: {
    display: "grid",
    gap: "0.75rem",
    padding: "0.6rem 1.25rem",
    background: "#F8FAFC",
    borderBottom: "1px solid #F1F5F9",
    fontSize: "0.7rem",
    fontWeight: 700,
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: "0.06em",
  },
  taskRow: {
    display: "grid",
    gap: "0.75rem",
    alignItems: "center",
    padding: "0.75rem 1.25rem",
    borderBottom: "1px solid #E2E8F0",
    background: "#fff",
    cursor: "pointer",
  },
  taskRowAlt: { background: "#F8FAFC" },
  taskRowHover: { background: "#F8FAFC" },
  weekCell: { fontSize: "0.8rem", fontWeight: 600, color: "#475569" },
  titleCell: {
    fontSize: "0.875rem",
    fontWeight: 500,
    color: "#1E293B",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  dueCell: { fontSize: "0.8rem", color: "#1E293B" },
  dueCellEmpty: { fontSize: "0.8rem", color: "#94A3B8" },
  assigneesCell: {
    fontSize: "0.75rem",
    color: "#475569",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  assigneePillsWrap: { display: "flex", flexWrap: "wrap", gap: "4px" },
  assigneePill: {
    display: "inline-block",
    padding: "1px 8px",
    borderRadius: 20,
    fontSize: 10,
    fontWeight: 600,
    background: "#F1F5F9",
    color: "#475569",
    whiteSpace: "nowrap",
  },
  badge: {
    padding: "2px 8px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 600,
    whiteSpace: "nowrap",
    display: "inline-block",
  },
  badgeCell: {
    textAlign: "left",
    width: "auto",
    justifySelf: "start",
  },
  // mobile card
  taskCardMobile: {
    padding: "0.875rem 1.25rem",
    borderBottom: "1px solid #E2E8F0",
    background: "#fff",
    display: "flex",
    flexDirection: "column",
    gap: "0.4rem",
    cursor: "pointer",
  },
  taskCardMobileAlt: { background: "#F8FAFC" },
  taskCardTopRow: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" },
  taskCardTitle: { fontSize: "0.9rem", fontWeight: 600, color: "#1E293B" },
  taskCardMeta: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" },
};

function PhaseBadge({ phase }) {
  const color = PHASE_COLORS[phase] || PHASE_COLORS.D;
  const bg = PHASE_BG[phase] || PHASE_BG.D;
  return (
    <span style={{ ...S.badge, background: bg, color }}>
      {phase} · {PHASE_LABELS[phase] || phase}
    </span>
  );
}

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG["Not Started"];
  return (
    <span style={{ ...S.badge, background: cfg.bg, color: cfg.color }}>
      {status}
    </span>
  );
}

// ── PersonSearchSelect ──────────────────────────────────────────────────────────
function PersonSearchSelect({ users, selectedPerson, onSelect, onClear, isMobile }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = users.filter(u => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  const displayValue = open ? query : (selectedPerson ? selectedPerson.name : query);

  function handlePick(user) {
    onSelect(user.id);
    setQuery("");
    setOpen(false);
  }

  function handleClear(e) {
    e.stopPropagation();
    onClear();
    setQuery("");
  }

  return (
    <div style={S.personSearchWrap} ref={wrapRef}>
      <div style={S.personInputWrap}>
        <input
          type="text"
          style={{ ...S.select, cursor: "text", ...(isMobile ? { fontSize: "16px" } : {}) }}
          placeholder="Search or select a person..."
          value={displayValue}
          onFocus={() => setOpen(true)}
          onChange={e => { setQuery(e.target.value); setOpen(true); }}
        />
        {selectedPerson && (
          <button type="button" style={S.personClearBtn} onClick={handleClear} aria-label="Clear selected person">
            ×
          </button>
        )}
      </div>
      {open && (
        <div style={S.personDropdown}>
          {filtered.length === 0 ? (
            <div style={S.personNoResults}>No matching users.</div>
          ) : (
            filtered.map(u => (
              <div
                key={u.id}
                style={S.personOption}
                onClick={() => handlePick(u)}
              >
                <div style={S.personOptionName}>{u.name}</div>
                <div style={S.personOptionEmail}>{u.email}</div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ── DashboardPage ─────────────────────────────────────────────────────────────
export default function DashboardPage({ currentUser, defaultYear }) {
  const isMobile = useIsMobile();

  const [users, setUsers]               = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);

  const [allTasks, setAllTasks]         = useState([]);
  const [loadedYear, setLoadedYear]     = useState(null);
  const [year, setYear]                 = useState(() => {
    if (YEARS.includes(defaultYear)) return defaultYear;
    const current = new Date().getFullYear();
    return YEARS.includes(current) ? current : 2026;
  });

  const [selectedPersonId, setSelectedPersonId] = useState("");
  const [selectedStatus, setSelectedStatus]     = useState("All Statuses");
  const [hoveredTaskId, setHoveredTaskId] = useState(null);
  const [selectedTask, setSelectedTask]   = useState(null);

  // fetch active users
  useEffect(() => {
    async function load() {
      try {
        const { data } = await axios.get(`${API_URL}/users`);
        setUsers(data.filter(u => u.active).sort((a, b) => a.name.localeCompare(b.name)));
      } catch {
        setUsers([]);
      } finally {
        setUsersLoading(false);
      }
    }
    load();
  }, []);

  // fetch all tasks across all weeks in parallel
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const weekNumbers = Array.from({ length: TOTAL_WEEKS }, (_, i) => i + 1);
      const results = await Promise.all(
        weekNumbers.map(w =>
          axios.get(`${API_URL}/tasks`, { params: { weekNumber: w, year } })
            .then(res => (Array.isArray(res.data) ? res.data : []).map(t => ({ ...t, year })))
            .catch(() => [])
        )
      );
      if (cancelled) return;
      setAllTasks(results.flat());
      setLoadedYear(year);
    }
    load();
    return () => { cancelled = true; };
  }, [year]);

  const selectedPerson = users.find(u => u.id === selectedPersonId) || null;
  const hasStatusFilter = selectedStatus !== "All Statuses";
  const hasAnyFilter = !!selectedPerson || hasStatusFilter;
  const showAssignees = hasAnyFilter && !selectedPerson;

  const filteredTasks = hasAnyFilter
    ? allTasks.filter(t => {
        if (selectedPerson && !t.assignees?.some(a => a.id === selectedPerson.id)) return false;
        if (hasStatusFilter && t.status !== selectedStatus) return false;
        return true;
      })
    : [];

  function handleClearFilters() {
    setSelectedPersonId("");
    setSelectedStatus("All Statuses");
  }

  function handleDetailStatusChange(taskId, newStatus) {
    setAllTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus } : t));
    setSelectedTask(prev => prev && prev.id === taskId ? { ...prev, status: newStatus } : prev);
  }

  const summary = {
    total: filteredTasks.length,
    completed: filteredTasks.filter(t => t.status === "Completed").length,
    inProgress: filteredTasks.filter(t => t.status === "In Progress").length,
    notStarted: filteredTasks.filter(t => t.status === "Not Started").length,
  };

  const semesterGroups = SEMESTERS.map(sem => ({
    ...sem,
    tasks: filteredTasks
      .filter(t => t.weekNumber >= sem.start && t.weekNumber <= sem.end)
      .sort((a, b) => a.weekNumber - b.weekNumber),
  })).filter(g => g.tasks.length > 0);

  const loading = usersLoading || loadedYear !== year;

  return (
    <div style={{ ...S.page, padding: isMobile ? "1rem" : "2rem" }}>
      {/* header */}
      <div>
        <h1 style={S.pageTitle}>Dashboard</h1>
        <p style={S.pageSubtitle}>All tasks across all weeks in {year}, filtered by person and status.</p>
      </div>

      {/* filters */}
      <div style={{ ...S.filtersBar, ...(isMobile ? { flexDirection: "column" } : {}) }}>
        <div style={S.formGroup}>
          <label style={S.label}>Person</label>
          <PersonSearchSelect
            users={users}
            selectedPerson={selectedPerson}
            onSelect={setSelectedPersonId}
            onClear={() => setSelectedPersonId("")}
            isMobile={isMobile}
          />
        </div>
        <div style={S.formGroup}>
          <label style={S.label}>Year</label>
          <select
            style={{ ...S.select, ...(isMobile ? { fontSize: "16px" } : {}) }}
            value={year}
            onChange={e => setYear(Number(e.target.value))}
          >
            {YEARS.map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
        <div style={S.formGroup}>
          <label style={S.label}>Status</label>
          <select
            style={{ ...S.select, ...(isMobile ? { fontSize: "16px" } : {}) }}
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value)}
          >
            <option value="All Statuses">All Statuses</option>
            {ALL_STATUSES.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {/* loading */}
      {loading ? (
        <div style={S.spinnerWrap}>
          <div style={{
            width: 28, height: 28, borderRadius: "50%",
            border: "3px solid #CBD5E1", borderTopColor: "#0C4A6E",
            animation: "pdc-dashboard-spin 0.75s linear infinite",
          }} />
          Loading all tasks...
          <style>{`@keyframes pdc-dashboard-spin { to { transform: rotate(360deg) } }`}</style>
        </div>
      ) : !hasAnyFilter ? (
        <div style={S.emptyState}>Select a person or status to view tasks</div>
      ) : (
        <>
          {/* summary bar */}
          <div style={S.summaryBar}>
            {filteredTasks.length > 0 ? (
              <span>
                {summary.total} task{summary.total === 1 ? "" : "s"} found{selectedPerson ? ` for ${selectedPerson.name}` : ""} · {summary.completed} completed · {summary.inProgress} in progress · {summary.notStarted} not started
              </span>
            ) : <span />}
            <button type="button" style={S.clearFiltersBtn} onClick={handleClearFilters}>
              Clear filters
            </button>
          </div>

          {filteredTasks.length === 0 ? (
            <div style={S.emptyState}>No tasks match the selected filters.</div>
          ) : (
            semesterGroups.map(sem => (
              <div key={sem.key} style={S.semesterCard}>
                <div style={S.semesterHeader}>
                  <h2 style={S.semesterTitle}>{sem.label}</h2>
                  <span style={S.semesterCount}>{sem.tasks.length}</span>
                </div>

                {isMobile ? (
                  sem.tasks.map((t, i) => (
                    <div
                      key={t.id}
                      style={{
                        ...S.taskCardMobile,
                        ...(i % 2 === 1 ? S.taskCardMobileAlt : {}),
                        ...(hoveredTaskId === t.id ? S.taskRowHover : {}),
                      }}
                      onClick={() => setSelectedTask(t)}
                      onMouseEnter={() => setHoveredTaskId(t.id)}
                      onMouseLeave={() => setHoveredTaskId(null)}
                    >
                      <div style={S.taskCardTopRow}>
                        <span style={S.taskCardTitle}>{t.title}</span>
                        <PhaseBadge phase={t.phase} />
                      </div>
                      {showAssignees && (
                        <div style={S.assigneePillsWrap}>
                          {(t.assignees || []).map((a, ai) => (
                            <span key={a.id || ai} style={S.assigneePill}>{a.name}</span>
                          ))}
                        </div>
                      )}
                      <div style={S.taskCardMeta}>
                        <span style={{ fontSize: "0.78rem", color: "#64748B" }}>{weekLabel(t.weekNumber)}</span>
                        <span style={t.dueDate ? S.dueCell : S.dueCellEmpty}>
                          {t.dueDate ? formatDate(t.dueDate) : "No due date"}
                        </span>
                        <StatusBadge status={t.status} />
                      </div>
                    </div>
                  ))
                ) : (
                  <>
                    <div style={{
                      ...S.tableHead,
                      gridTemplateColumns: showAssignees
                        ? "70px 90px 1fr 200px 130px 130px"
                        : "70px 90px 1fr 130px 130px",
                    }}>
                      <span>Week</span>
                      <span>Phase</span>
                      <span>Task Title</span>
                      {showAssignees && <span>Assignees</span>}
                      <span>Due Date</span>
                      <span>Status</span>
                    </div>
                    {sem.tasks.map((t, i) => (
                      <div
                        key={t.id}
                        style={{
                          ...S.taskRow,
                          gridTemplateColumns: showAssignees
                            ? "70px 90px 1fr 200px 130px 130px"
                            : "70px 90px 1fr 130px 130px",
                          ...(i % 2 === 1 ? S.taskRowAlt : {}),
                          ...(hoveredTaskId === t.id ? S.taskRowHover : {}),
                        }}
                        onClick={() => setSelectedTask(t)}
                        onMouseEnter={() => setHoveredTaskId(t.id)}
                        onMouseLeave={() => setHoveredTaskId(null)}
                      >
                        <span style={S.weekCell}>{weekLabel(t.weekNumber)}</span>
                        <span style={S.badgeCell}><PhaseBadge phase={t.phase} /></span>
                        <span style={S.titleCell}>{t.title}</span>
                        {showAssignees && (
                          <span style={S.assigneesCell}>
                            {(t.assignees || []).map(a => a.name).join(", ") || "—"}
                          </span>
                        )}
                        <span style={t.dueDate ? S.dueCell : S.dueCellEmpty}>
                          {t.dueDate ? formatDate(t.dueDate) : "No due date"}
                        </span>
                        <span style={S.badgeCell}><StatusBadge status={t.status} /></span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            ))
          )}
        </>
      )}

      {/* task detail modal */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          currentUser={currentUser}
          onClose={() => setSelectedTask(null)}
          onStatusChange={handleDetailStatusChange}
          phaseConfig={{
            color: PHASE_COLORS[selectedTask.phase] || PHASE_COLORS.D,
            label: PHASE_LABELS[selectedTask.phase] || selectedTask.phase,
          }}
        />
      )}
    </div>
  );
}
