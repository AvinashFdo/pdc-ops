import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { API_URL } from "../auth/authConfig";
import TaskForm from "../components/TaskForm";
import TaskEditForm from "../components/TaskEditForm";
import TaskDetailModal from "../components/TaskDetailModal";
import ConfirmModal from "../components/ConfirmModal";
import RecurringTaskModal from "../components/RecurringTaskModal";
import { useIsMobile } from "../hooks/useIsMobile";
import { YEARS } from "../constants/years";

// ── constants ──────────────────────────────────────────────────────────────────
const PHASES = [
  { key: "P", label: "Plan",    color: "#C2622D" },
  { key: "D", label: "Deliver", color: "#2E6FA3" },
  { key: "C", label: "Close",   color: "#3A7D5B" },
];

const DOT_COLORS = { P: "#F97316", D: "#3B82F6", C: "#22C55E" };

const SEMESTERS = [
  { label: "Autumn", start: 1,  end: 17 },
  { label: "Spring", start: 18, end: 34 },
  { label: "Summer", start: 35, end: 51 },
  { label: "Year Close", start: 52, end: 52 },
];

const STATUS_CONFIG = {
  "Not Started": { bg: "#F1F5F9", color: "#64748B", border: "#E2E8F0" },
  "In Progress": { bg: "#EFF6FF", color: "#2563EB", border: "#BFDBFE" },
  "Completed":   { bg: "#F0FDF4", color: "#166534", border: "#BBF7D0" },
};

const ALL_STATUSES = ["Not Started", "In Progress", "Completed"];
const AVATAR_PALETTE = ["#0C4A6E", "#2E6FA3", "#C2622D", "#3A7D5B", "#7C3AED", "#BE185D"];

const PHASE_CARD = {
  P: { cardBorder: "#FBBF8A", cardBg: "#FFF4EE", colBg: "#FFF4EE", subtitle: "Planning for upcoming semester" },
  D: { cardBorder: "#93C5FD", cardBg: "#EFF7FF", colBg: "#EFF7FF", subtitle: "Delivering current semester" },
  C: { cardBorder: "#86EFAC", cardBg: "#F0FAF4", colBg: "#F0FAF4", subtitle: "Closing previous semester" },
};

// ── helpers ───────────────────────────────────────────────────────────────────
function getInitials(name) {
  const parts = (name || "?").trim().split(/\s+/);
  return parts.length === 1
    ? parts[0][0].toUpperCase()
    : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function avatarColor(name) {
  let h = 0;
  for (const c of (name || "")) h = (h * 31 + c.charCodeAt(0)) & 0xffff;
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length];
}

function semesterOf(week) {
  return SEMESTERS.find(s => week >= s.start && week <= s.end) || SEMESTERS[0];
}

function getInitialYear() {
  const saved = Number(localStorage.getItem("pdc-selected-year"));
  if (YEARS.includes(saved)) return saved;
  const current = new Date().getFullYear();
  return YEARS.includes(current) ? current : 2026;
}

function weekLabel(week) {
  const sem = semesterOf(week);
  // Single-week semesters keep the absolute number for clarity
  if (sem.start === sem.end) return `Wk ${week}`;
  return `Wk ${week - sem.start + 1}`;
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  // ISO timestamps parsed directly; date-only strings get a local-time anchor
  const d = String(dateStr).includes("T")
    ? new Date(dateStr)
    : new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// ── styles ────────────────────────────────────────────────────────────────────
const S = {
  wrapper: {
    display: "flex",
    height: "calc(100vh - 56px)",
    overflow: "hidden",
    fontFamily: "'Segoe UI', system-ui, sans-serif",
  },

  // sidebar
  sidebar: {
    width: 190,
    minWidth: 190,
    background: "#1E293B",
    overflowY: "auto",
    flexShrink: 0,
    display: "flex",
    flexDirection: "column",
  },
  sidebarTop: {
    padding: "0.875rem 0.875rem 0.6rem",
    borderBottom: "1px solid rgba(255,255,255,0.06)",
  },
  sidebarTopLabel: {
    fontSize: "0.65rem",
    fontWeight: 700,
    color: "#475569",
    letterSpacing: "0.1em",
    textTransform: "uppercase",
  },
  semHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0.5rem 0.875rem",
    cursor: "pointer",
    userSelect: "none",
    background: "rgba(255,255,255,0.03)",
    borderBottom: "1px solid rgba(255,255,255,0.05)",
    borderTop: "1px solid rgba(255,255,255,0.05)",
    marginTop: "0.25rem",
  },
  semLabel: {
    fontSize: "0.7rem",
    fontWeight: 600,
    color: "#64748B",
    letterSpacing: "0.04em",
    textTransform: "uppercase",
  },
  semChevron: {
    fontSize: "0.6rem",
    color: "#475569",
  },
  weekDots: {
    display: "flex",
    gap: "3px",
    alignItems: "center",
    flexShrink: 0,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: "50%",
    flexShrink: 0,
  },

  // main
  main: {
    flex: 1,
    overflowY: "auto",
    display: "flex",
    flexDirection: "column",
    background: "#F1F5F9",
    minWidth: 0,
  },
  mainHeader: {
    position: "sticky",
    top: 0,
    zIndex: 10,
    padding: "1rem 1.5rem",
    borderBottom: "1px solid #E2E8F0",
    background: "#fff",
    flexShrink: 0,
  },
  weekTitle: {
    fontSize: "1.3rem",
    fontWeight: 800,
    color: "#0C4A6E",
    margin: "0 0 0.25rem",
  },
  semesterChip: {
    display: "inline-block",
    fontSize: "0.72rem",
    fontWeight: 600,
    color: "#64748B",
    background: "#F1F5F9",
    border: "1px solid #E2E8F0",
    borderRadius: "9999px",
    padding: "0.15rem 0.6rem",
  },

  // columns
  columnsWrap: {
    flex: 1,
    padding: "1.25rem 1.5rem",
    display: "grid",
    gridTemplateColumns: "1fr 1fr 1fr",
    gap: "1rem",
    alignContent: "start",
  },
  column: {
    background: "#fff",
    borderRadius: "0.75rem",
    overflow: "hidden",
    boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
    display: "flex",
    flexDirection: "column",
  },
  colHeader: {
    padding: "0.75rem 1rem",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  },
  colTitle: {
    fontSize: "0.875rem",
    fontWeight: 700,
  },
  colBody: {
    flex: 1,
    padding: "0.5rem",
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    minHeight: "80px",
  },
  emptyCol: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#CBD5E1",
    fontSize: "0.8rem",
    padding: "1.5rem 1rem",
    textAlign: "center",
    minHeight: "80px",
  },

  // task card
  taskCard: {
    borderRadius: "0.5rem",
    padding: "0.75rem",
    cursor: "pointer",
    boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
  },
  taskCardActive: {
    background: "#F0F9FF",
    border: "1px solid #BAE6FD",
  },
  titleRow: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "8px",
  },
  taskTitle: {
    fontSize: "14px",
    fontWeight: 600,
    color: "#1E293B",
    lineHeight: 1.4,
    flex: 1,
  },
  taskDesc: {
    fontSize: "12px",
    color: "#64748B",
    marginTop: "4px",
    lineHeight: 1.4,
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
  },
  taskDue: {
    fontSize: "0.7rem",
    color: "#94A3B8",
    display: "block",
    marginTop: "6px",
  },
  statusRow: {
    display: "flex",
    gap: "0.3rem",
    marginTop: "0.6rem",
    flexWrap: "wrap",
  },
  statusBtn: {
    padding: "0.25rem 0.6rem",
    borderRadius: "9999px",
    fontSize: "0.7rem",
    fontWeight: 600,
    cursor: "pointer",
    border: "1px solid",
    fontFamily: "inherit",
  },
  cardFooter: {
    marginTop: "8px",
    fontSize: "12px",
    color: "#475569",
    fontWeight: 500,
  },
  adminBtn: {
    background: "none",
    border: "none",
    cursor: "pointer",
    padding: "2px 5px",
    borderRadius: "4px",
    fontSize: "12px",
    lineHeight: 1,
    opacity: 0.75,
    fontFamily: "inherit",
  },

  // add task
  addTaskBtn: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.3rem",
    margin: "0.5rem",
    padding: "0.5rem",
    borderRadius: "0.4rem",
    background: "none",
    border: "1px dashed #CBD5E1",
    color: "#94A3B8",
    fontSize: "0.8rem",
    cursor: "pointer",
    fontFamily: "inherit",
    flexShrink: 0,
  },

  // bottom nav
  bottomNav: {
    position: "sticky",
    bottom: 0,
    zIndex: 10,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0.875rem 1.5rem",
    background: "#fff",
    borderTop: "1px solid #E2E8F0",
    flexShrink: 0,
  },
  navBtn: {
    padding: "0.45rem 1rem",
    background: "#F1F5F9",
    border: "1px solid #E2E8F0",
    borderRadius: "0.5rem",
    fontSize: "0.8rem",
    fontWeight: 500,
    color: "#475569",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  navBtnDisabled: {
    opacity: 0.4,
    cursor: "not-allowed",
  },

  // loading & error
  loadingArea: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "column",
    gap: "0.75rem",
    color: "#94A3B8",
    fontSize: "0.875rem",
    padding: "3rem",
  },
  errorBanner: {
    margin: "1rem 1.5rem 0",
    padding: "0.75rem 1rem",
    background: "#FEF2F2",
    border: "1px solid #FECACA",
    borderRadius: "0.5rem",
    color: "#DC2626",
    fontSize: "0.875rem",
    display: "flex",
    alignItems: "center",
    gap: "0.75rem",
  },
};

// ── Spinner ───────────────────────────────────────────────────────────────────
function Spinner({ size = "1.1rem" }) {
  return (
    <span style={{
      display: "inline-block",
      width: size,
      height: size,
      border: "2px solid #CBD5E1",
      borderTopColor: "#0C4A6E",
      borderRadius: "50%",
      animation: "pdc-spin 0.7s linear infinite",
      flexShrink: 0,
    }} />
  );
}

// ── StatusBadge ───────────────────────────────────────────────────────────────
function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG["Not Started"];
  return (
    <span style={{
      display: "inline-flex",
      alignItems: "center",
      padding: "0.12rem 0.5rem",
      borderRadius: "9999px",
      fontSize: "0.68rem",
      fontWeight: 600,
      background: cfg.bg,
      color: cfg.color,
      border: `1px solid ${cfg.border}`,
      whiteSpace: "nowrap",
    }}>
      {status}
    </span>
  );
}

// ── AssigneePills ─────────────────────────────────────────────────────────────
function AssigneePills({ assignees }) {
  if (!assignees || assignees.length === 0) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "6px" }}>
      {assignees.map((a, i) => (
        <div
          key={a.id || i}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            background: "#F1F5F9",
            borderRadius: "20px",
            padding: "2px 8px 2px 2px",
            fontSize: "12px",
          }}
        >
          <div style={{
            width: "1.1rem",
            height: "1.1rem",
            borderRadius: "50%",
            background: avatarColor(a.name),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#fff",
            fontWeight: 700,
            fontSize: "0.5rem",
            flexShrink: 0,
            userSelect: "none",
          }}>
            {getInitials(a.name)}
          </div>
          <span style={{ color: "#475569", fontWeight: 500 }}>{a.name}</span>
        </div>
      ))}
    </div>
  );
}

// ── CcPills ───────────────────────────────────────────────────────────────────
function CcPills({ cc }) {
  if (!cc || cc.length === 0) return null;
  return (
    <div style={{ marginTop: "6px" }}>
      <span style={{ color: "#64748B", fontSize: "11px", fontWeight: 600 }}>CC:</span>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "4px" }}>
        {cc.map((c, i) => (
          <div
            key={c.id || i}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              background: "#F1F5F9",
              borderRadius: "20px",
              padding: "2px 8px 2px 2px",
              fontSize: "12px",
            }}
          >
            <div style={{
              width: "1.1rem",
              height: "1.1rem",
              borderRadius: "50%",
              background: avatarColor(c.name),
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              fontWeight: 700,
              fontSize: "0.5rem",
              flexShrink: 0,
              userSelect: "none",
            }}>
              {getInitials(c.name)}
            </div>
            <span style={{ color: "#64748B", fontWeight: 500 }}>{c.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── TaskCard ──────────────────────────────────────────────────────────────────
function TaskCard({ task, phase, canEdit, currentUser, isUpdating, index, total, onStatusUpdate, onEdit, onDelete, onMoveUp, onMoveDown, onCardClick }) {
  const pc = PHASE_CARD[phase] || PHASE_CARD.P;
  const phaseColor = PHASES.find(p => p.key === phase)?.color || "#0C4A6E";
  const canUpdateStatus = task.assignees?.some(a => a.id === currentUser?.id);

  return (
    <div
      style={{ ...S.taskCard, background: pc.cardBg, border: `1px solid ${pc.cardBorder}`, cursor: canEdit ? "default" : "pointer" }}
      onClick={() => { if (!canEdit && onCardClick) onCardClick(task); }}
    >
      {/* title (left) + right col: badge + admin buttons */}
      <div style={S.titleRow}>
        <span style={S.taskTitle}>{task.title}</span>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "4px", flexShrink: 0 }}>
          <StatusBadge status={task.status} />
          {canEdit && (
            <div style={{ display: "flex", gap: "3px" }}>
              <button
                style={{ ...S.adminBtn, fontSize: "11px", opacity: index === 0 ? 0.3 : 0.75, cursor: index === 0 ? "default" : "pointer" }}
                title="Move up"
                disabled={index === 0}
                onClick={e => { e.stopPropagation(); onMoveUp(); }}
              >▲</button>
              <button
                style={{ ...S.adminBtn, fontSize: "11px", opacity: index === total - 1 ? 0.3 : 0.75, cursor: index === total - 1 ? "default" : "pointer" }}
                title="Move down"
                disabled={index === total - 1}
                onClick={e => { e.stopPropagation(); onMoveDown(); }}
              >▼</button>
              <button
                style={S.adminBtn}
                title="Edit task"
                onClick={e => { e.stopPropagation(); onEdit(task); }}
              >✏️</button>
              <button
                style={{ ...S.adminBtn, color: "#DC2626" }}
                title="Delete task"
                onClick={e => { e.stopPropagation(); onDelete(task); }}
              >🗑️</button>
            </div>
          )}
        </div>
      </div>

      {/* description - max 2 lines */}
      {task.description && (
        <div style={S.taskDesc}>{task.description}</div>
      )}

      {/* due date */}
      {task.dueDate && (
        <span style={S.taskDue}>Due: {formatDate(task.dueDate)}</span>
      )}

      {/* assignee pills */}
      <AssigneePills assignees={task.assignees} />

      {/* cc pills */}
      <CcPills cc={task.cc} />

      {/* status dropdown - admin or assigned user */}
      {canUpdateStatus && (
        <select
          value={task.status}
          disabled={isUpdating}
          onChange={e => onStatusUpdate(task, phase, e.target.value)}
          onClick={e => e.stopPropagation()}
          style={{
            marginTop: "8px",
            width: "100%",
            padding: "0.3rem 0.5rem",
            border: `1px solid ${phaseColor}55`,
            borderRadius: "0.4rem",
            fontSize: "0.78rem",
            color: "#1E293B",
            background: "#fff",
            cursor: isUpdating ? "not-allowed" : "pointer",
            fontFamily: "inherit",
            outline: "none",
            opacity: isUpdating ? 0.6 : 1,
          }}
        >
          {ALL_STATUSES.map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      )}

      <div style={S.cardFooter}>
        By {task.createdBy?.name || "Unknown"} · {formatDate(task.createdAt)}
      </div>
    </div>
  );
}

// ── PhaseColumn ───────────────────────────────────────────────────────────────
function PhaseColumn({ phase, label, color, tasks, canEdit, currentUser, updatingId, onStatusUpdate, onAddTask, onEditTask, onDeleteTask, onReorder, onCardClick }) {
  const pc = PHASE_CARD[phase] || PHASE_CARD.P;
  return (
    <div style={{ ...S.column, background: "#FFFFFF", border: `1px solid ${pc.cardBorder}` }}>
      {/* solid phase-color header */}
      <div style={{ ...S.colHeader, background: color, flexDirection: "column", alignItems: "flex-start", gap: "2px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
          <span style={{ ...S.colTitle, color: "#fff" }}>{phase} - {label}</span>
          <span style={{
            fontSize: "0.72rem",
            fontWeight: 700,
            padding: "0.1rem 0.5rem",
            borderRadius: "9999px",
            background: "rgba(255,255,255,0.25)",
            color: "#fff",
          }}>
            {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
          </span>
        </div>
        <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.75)" }}>{pc.subtitle}</span>
      </div>

      <div style={S.colBody}>
        {tasks.length === 0 ? (
          <div style={S.emptyCol}>No tasks</div>
        ) : (
          tasks.map((task, idx) => (
            <TaskCard
              key={task.id}
              task={task}
              phase={phase}
              index={idx}
              total={tasks.length}
              canEdit={canEdit}
              currentUser={currentUser}
              isUpdating={updatingId === task.id}
              onStatusUpdate={onStatusUpdate}
              onEdit={onEditTask}
              onDelete={onDeleteTask}
              onMoveUp={() => onReorder(phase, task.id, "up")}
              onMoveDown={() => onReorder(phase, task.id, "down")}
              onCardClick={onCardClick}
            />
          ))
        )}
      </div>

      {canEdit && (
        <button
          style={{ ...S.addTaskBtn, border: `1px dashed ${color}`, color }}
          onClick={onAddTask}
        >
          + Add Task
        </button>
      )}

    </div>
  );
}

// ── YearSelector ──────────────────────────────────────────────────────────────
function YearSelector({ year, onChange, isMobile }) {
  return (
    <select
      value={year}
      onChange={e => onChange(Number(e.target.value))}
      aria-label="Year"
      style={{
        background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, color: "#1E293B",
        padding: "6px 10px", fontSize: isMobile ? 16 : 14, fontWeight: 600,
        cursor: "pointer", fontFamily: "inherit", outline: "none", flexShrink: 0,
      }}
    >
      {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
    </select>
  );
}

// ── ManualPage ────────────────────────────────────────────────────────────────
export default function ManualPage({ currentUser, onTogglePrintView }) {
  const [selectedWeek, setSelectedWeek] = useState(() => {
    const saved = Number(localStorage.getItem("pdc-current-week"));
    return saved >= 1 && saved <= 52 ? saved : 1;
  });
  const [selectedYear, setSelectedYear] = useState(getInitialYear);
  const [tasks, setTasks]               = useState({ P: [], D: [], C: [] });
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState(null);
  const [weekDotData, setWeekDotData]   = useState({});
  const [collapsed, setCollapsed]       = useState({});
  const [updatingId, setUpdatingId]     = useState(null);
  const [taskForm, setTaskForm]         = useState({ open: false, phase: null });
  const [editModal, setEditModal]       = useState({ open: false, task: null });
  const [confirmModal, setConfirmModal] = useState(null);
  const [filterStatus, setFilterStatus] = useState("All Statuses");
  const [filterPerson, setFilterPerson] = useState("");
  const [myTasksOnly, setMyTasksOnly]   = useState(false);
  const [allUsers, setAllUsers]         = useState([]);
  const [editMode, setEditMode]         = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [showCopyConfirm, setShowCopyConfirm] = useState(false);
  const [copyProgress, setCopyProgress] = useState(null);
  const [copySuccess, setCopySuccess]   = useState(false);
  const [showRecurringModal, setShowRecurringModal] = useState(false);
  const [copyTarget, setCopyTarget]               = useState(null);
  const [showCopyDropdown, setShowCopyDropdown]   = useState(false);
  const [showYearCopyConfirm, setShowYearCopyConfirm] = useState(false);
  const [yearCopy, setYearCopy]                   = useState(null);   // { target, week } while running
  const [yearCopyMessage, setYearCopyMessage]     = useState(null);   // { text, warn }
  const yearCopyRunningRef = useRef(false);
  const yearCopyTimerRef   = useRef(null);

  const yearRef = useRef(selectedYear);
  const isMountRef = useRef(true);
  const copyDropdownRef = useRef(null);
  const canEdit = currentUser?.role === "Admin" && editMode;

  // fetch active users for the person filter dropdown (admin only, mount-once)
  useEffect(() => {
    if (currentUser?.role !== "Admin") return;
    axios.get(`${API_URL}/users`)
      .then(({ data }) => setAllUsers((data ?? []).filter(u => u.active)))
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // inject spin keyframe once
  useEffect(() => {
    if (document.getElementById("pdc-spin-style")) return;
    const el = document.createElement("style");
    el.id = "pdc-spin-style";
    el.textContent = "@keyframes pdc-spin { to { transform: rotate(360deg); } }";
    document.head.appendChild(el);
  }, []);

  // persist selected week across page refreshes
  useEffect(() => {
    localStorage.setItem("pdc-current-week", selectedWeek);
  }, [selectedWeek]);

  // persist selected year across page refreshes
  useEffect(() => {
    localStorage.setItem("pdc-selected-year", selectedYear);
  }, [selectedYear]);

  function changeYear(year) {
    if (!YEARS.includes(year) || year === selectedYear) return;
    yearRef.current = year;
    setWeekDotData({});
    setTasks({ P: [], D: [], C: [] });
    setSelectedYear(year);
  }

  // close copy dropdown on outside click
  useEffect(() => {
    if (!showCopyDropdown) return;
    function handleClickOutside(e) {
      if (copyDropdownRef.current && !copyDropdownRef.current.contains(e.target)) {
        setShowCopyDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showCopyDropdown]);

  // fetch tasks when week changes (mount is handled by the init effect below)
  useEffect(() => {
    if (isMountRef.current) { isMountRef.current = false; return; }
    fetchTasks(selectedWeek);
  }, [selectedWeek]);

  // on mount and whenever the year changes: load the current week then background-fill dot data for all other weeks
  useEffect(() => {
    const initWeek = selectedWeek; // closure captures value at the time the year changed
    const year = selectedYear;
    let cancelled = false;
    async function init() {
      await fetchTasks(initWeek, year);
      const others = Array.from({ length: 52 }, (_, i) => i + 1).filter(w => w !== initWeek);
      const BATCH = 5;
      for (let i = 0; i < others.length; i += BATCH) {
        if (cancelled) return;
        await Promise.all(
          others.slice(i, i + BATCH).map(async w => {
            try {
              const { data } = await axios.get(`${API_URL}/tasks`, { params: { weekNumber: w, year } });
              if (cancelled) return;
              const arr = Array.isArray(data) ? data : [];
              setWeekDotData(prev => ({
                ...prev,
                [w]: {
                  P: arr.some(t => t.phase === "P"),
                  D: arr.some(t => t.phase === "D"),
                  C: arr.some(t => t.phase === "C"),
                },
              }));
            } catch {
              // skip weeks that fail silently
            }
          })
        );
      }
    }
    init();
    return () => { cancelled = true; };
  }, [selectedYear]); // eslint-disable-line react-hooks/exhaustive-deps

  async function fetchTasks(week, year = selectedYear) {
    setLoading(true);
    setError(null);
    let stale = false;
    try {
      const { data } = await axios.get(`${API_URL}/tasks`, { params: { weekNumber: week, year } });
      if (year !== yearRef.current) { stale = true; return; }
      const grouped = { P: [], D: [], C: [] };
      for (const t of (Array.isArray(data) ? data : [])) {
        if (grouped[t.phase] !== undefined) grouped[t.phase].push(t);
      }
      setTasks(grouped);
      setWeekDotData(prev => ({
        ...prev,
        [week]: {
          P: grouped.P.length > 0,
          D: grouped.D.length > 0,
          C: grouped.C.length > 0,
        },
      }));
    } catch {
      if (year === yearRef.current) setError("Failed to load tasks.");
      else stale = true;
    } finally {
      if (!stale) setLoading(false);
    }
  }

  async function handleStatusUpdate(task, phase, newStatus) {
    if (task.status === newStatus) return;
    setUpdatingId(task.id);
    try {
      await axios.put(`${API_URL}/tasks/${task.id}`, { status: newStatus });
      setTasks(prev => ({
        ...prev,
        [phase]: prev[phase].map(t => t.id === task.id ? { ...t, status: newStatus } : t),
      }));
    } catch {
      // silent - dropdown reverts on next render
    } finally {
      setUpdatingId(null);
    }
  }

  function handleTaskDelete(task, phase) {
    setConfirmModal({ taskId: task.id, phase });
  }

  async function confirmTaskDelete() {
    const { taskId, phase } = confirmModal;
    setConfirmModal(null);
    try {
      await axios.delete(`${API_URL}/tasks/${taskId}`);
      setTasks(prev => {
        const updated = prev[phase].filter(t => t.id !== taskId);
        setWeekDotData(wp => ({
          ...wp,
          [selectedWeek]: { ...wp[selectedWeek], [phase]: updated.length > 0 },
        }));
        return { ...prev, [phase]: updated };
      });
    } catch {
      alert("Failed to delete task. Please try again.");
    }
  }

  function handleTaskCreated(newTask) {
    setTasks(prev => ({
      ...prev,
      [newTask.phase]: [...prev[newTask.phase], newTask],
    }));
    setWeekDotData(prev => ({
      ...prev,
      [selectedWeek]: { ...prev[selectedWeek], [newTask.phase]: true },
    }));
  }

  function handleTaskUpdated(updatedTask) {
    setTasks(prev => ({
      ...prev,
      [updatedTask.phase]: prev[updatedTask.phase].map(t =>
        t.id === updatedTask.id ? updatedTask : t
      ),
    }));
  }

  function handleReorder(phase, taskId, direction) {
    setTasks(prev => {
      const list = [...prev[phase]];
      const index = list.findIndex(t => t.id === taskId);
      if (index === -1) return prev;
      const swapIdx = direction === "up" ? index - 1 : index + 1;
      if (swapIdx < 0 || swapIdx >= list.length) return prev;
      [list[index], list[swapIdx]] = [list[swapIdx], list[index]];
      return { ...prev, [phase]: list };
    });
  }

  function handleCardClick(task) {
    if (!canEdit) setSelectedTask(task);
  }

  function handleDetailStatusChange(taskId, newStatus) {
    setTasks(prev => {
      const updated = {};
      for (const phase of ["P", "D", "C"]) {
        updated[phase] = prev[phase].map(t =>
          t.id === taskId ? { ...t, status: newStatus } : t
        );
      }
      return updated;
    });
    setSelectedTask(prev => prev?.id === taskId ? { ...prev, status: newStatus } : prev);
  }

  async function handleCopyToSem23(target) {
    setShowCopyConfirm(false);
    setCopySuccess(false);
    const dotUpdates = {};
    const copyYear = selectedYear;
    try {
      for (let batchStart = 1; batchStart <= 17; batchStart += 3) {
        const batchWeeks = [];
        for (let w = batchStart; w <= Math.min(batchStart + 2, 17); w++) {
          batchWeeks.push(w);
        }
        setCopyProgress({ week: batchStart });
        await Promise.all(batchWeeks.map(async (w) => {
          const { data: sem1Tasks } = await axios.get(`${API_URL}/tasks`, { params: { weekNumber: w, year: copyYear } });
          for (const task of (Array.isArray(sem1Tasks) ? sem1Tasks : [])) {
            const posts = [];
            if (target === "S2" || target === "S2S3") {
              posts.push(axios.post(`${API_URL}/tasks`, {
                weekNumber: w + 17, year: copyYear, phase: task.phase,
                title: task.title, description: task.description,
                assignees: [], dueDate: "", status: "Not Started",
                createdBy: currentUser, silent: true,
              }));
              if (!dotUpdates[w + 17]) dotUpdates[w + 17] = {};
              dotUpdates[w + 17][task.phase] = true;
            }
            if (target === "S3" || target === "S2S3") {
              posts.push(axios.post(`${API_URL}/tasks`, {
                weekNumber: w + 34, year: copyYear, phase: task.phase,
                title: task.title, description: task.description,
                assignees: [], dueDate: "", status: "Not Started",
                createdBy: currentUser, silent: true,
              }));
              if (!dotUpdates[w + 34]) dotUpdates[w + 34] = {};
              dotUpdates[w + 34][task.phase] = true;
            }
            await Promise.all(posts);
          }
        }));
      }
      setCopyProgress(null);
      setCopySuccess(true);
      if (copyYear === yearRef.current) {
        setWeekDotData(prev => ({ ...prev, ...dotUpdates }));
        fetchTasks(selectedWeek, copyYear);
      }
    } catch (err) {
      console.error("Copy failed:", err);
      setCopyProgress(null);
    }
  }

  useEffect(() => () => clearTimeout(yearCopyTimerRef.current), []);

  async function handleCopyYear() {
    if (yearCopyRunningRef.current) return;
    yearCopyRunningRef.current = true;
    setShowYearCopyConfirm(false);
    clearTimeout(yearCopyTimerRef.current);
    setYearCopyMessage(null);

    const sourceYear = selectedYear;
    const targetYear = selectedYear + 1;
    const user = { id: currentUser.id, name: currentUser.name, email: currentUser.email };
    const weeks = Array.from({ length: 52 }, (_, i) => i + 1);
    const BATCH = 5;
    const keyOf = (week, phase, title) => `${week}|${phase}|${String(title ?? "").trim().toLowerCase()}`;
    const existing = new Set();
    const unknownTargetWeeks = new Set();
    let created = 0, skipped = 0, failed = 0;

    setYearCopy({ target: targetYear, week: 1 });
    try {
      // 1) learn what already exists in the target year
      for (let i = 0; i < weeks.length; i += BATCH) {
        await Promise.all(weeks.slice(i, i + BATCH).map(async w => {
          try {
            const { data } = await axios.get(`${API_URL}/tasks`, { params: { weekNumber: w, year: targetYear } });
            for (const t of (Array.isArray(data) ? data : [])) existing.add(keyOf(w, t.phase, t.title));
          } catch (err) {
            console.error(`Copy year: failed to read ${targetYear} week ${w}:`, err);
            unknownTargetWeeks.add(w);
          }
        }));
      }

      // 2) copy the source year, skipping anything that already exists
      for (let i = 0; i < weeks.length; i += BATCH) {
        setYearCopy({ target: targetYear, week: weeks[i] });
        const toCreate = [];
        await Promise.all(weeks.slice(i, i + BATCH).map(async w => {
          let data;
          try {
            ({ data } = await axios.get(`${API_URL}/tasks`, { params: { weekNumber: w, year: sourceYear } }));
          } catch (err) {
            console.error(`Copy year: failed to read ${sourceYear} week ${w}:`, err);
            failed += 1;
            return;
          }
          const sourceTasks = Array.isArray(data) ? data : [];
          if (unknownTargetWeeks.has(w)) {
            failed += sourceTasks.length;
            return;
          }
          for (const t of sourceTasks) {
            const key = keyOf(w, t.phase, t.title);
            if (existing.has(key)) { skipped += 1; continue; }
            existing.add(key);
            toCreate.push({ w, t });
          }
        }));

        for (let j = 0; j < toCreate.length; j += BATCH) {
          await Promise.all(toCreate.slice(j, j + BATCH).map(async ({ w, t }) => {
            try {
              await axios.post(`${API_URL}/tasks`, {
                weekNumber: w,
                year: Number(targetYear),
                phase: t.phase,
                title: t.title,
                description: t.description ?? "",
                assignees: [],
                cc: [],
                dueDate: "",
                createdBy: user,
                silent: true,
              });
              created += 1;
            } catch (err) {
              console.error(`Copy year: failed to create "${t.title}" in week ${w}:`, err);
              failed += 1;
            }
          }));
        }
      }
    } finally {
      yearCopyRunningRef.current = false;
      setYearCopy(null);
      let text = `Copied ${created} task${created === 1 ? "" : "s"} to ${targetYear}`;
      if (skipped > 0) text += ` (${skipped} skipped as duplicates)`;
      if (failed > 0) text += ` (${failed} failed, run it again to retry)`;
      setYearCopyMessage({ text, warn: failed > 0 });
      yearCopyTimerRef.current = setTimeout(() => setYearCopyMessage(null), 6000);
    }
  }

  async function handleRecurringComplete(affectedWeeks) {
    fetchTasks(selectedWeek);
    const BATCH = 5;
    for (let i = 0; i < affectedWeeks.length; i += BATCH) {
      await Promise.all(
        affectedWeeks.slice(i, i + BATCH).map(async w => {
          if (w === selectedWeek) return; // already refreshed by fetchTasks
          try {
            const year = selectedYear;
            const { data } = await axios.get(`${API_URL}/tasks`, { params: { weekNumber: w, year } });
            if (year !== yearRef.current) return;
            const arr = Array.isArray(data) ? data : [];
            setWeekDotData(prev => ({
              ...prev,
              [w]: {
                P: arr.some(t => t.phase === "P"),
                D: arr.some(t => t.phase === "D"),
                C: arr.some(t => t.phase === "C"),
              },
            }));
          } catch {
            // skip weeks that fail silently
          }
        })
      );
    }
  }

  function applyFilters(taskList) {
    if (currentUser?.role === "Admin") {
      return taskList.filter(t =>
        (filterStatus === "All Statuses" || t.status === filterStatus) &&
        (filterPerson === "" || t.assignees?.some(a => a.name === filterPerson))
      );
    }
    if (myTasksOnly) {
      return taskList.filter(t => t.assignees?.some(a => a.id === currentUser?.id));
    }
    return taskList;
  }

  const hasAdminFilter = filterStatus !== "All Statuses" || filterPerson !== "";
  const isMobile = useIsMobile();

  const currentSem = semesterOf(selectedWeek);

  return (
    <div style={{ ...S.wrapper, ...(isMobile ? { height: "auto", overflow: "visible" } : {}) }}>

      {/* ── sidebar (desktop only) ─────────────────────────────────────── */}
      {!isMobile && <div style={S.sidebar}>
        <div style={S.sidebarTop}>
          <span style={S.sidebarTopLabel}>PDC Schedule</span>
        </div>

        {SEMESTERS.map(sem => {
          const isCollapsed = !!collapsed[sem.label];
          return (
            <div key={sem.label}>
              <div
                style={S.semHeader}
                onClick={() => setCollapsed(prev => ({ ...prev, [sem.label]: !prev[sem.label] }))}
              >
                <span style={S.semLabel}>{sem.label}</span>
                <span style={S.semChevron}>{isCollapsed ? "▶" : "▼"}</span>
              </div>

              {!isCollapsed && Array.from(
                { length: sem.end - sem.start + 1 },
                (_, i) => {
                  const week = sem.start + i;
                  const isSelected = week === selectedWeek;
                  const phases = weekDotData[week] || {};
                  return (
                    <div
                      key={week}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "0.35rem 0.875rem 0.35rem 1rem",
                        cursor: "pointer",
                        fontSize: "0.8rem",
                        fontWeight: isSelected ? 600 : 400,
                        color: isSelected ? "#fff" : "#94A3B8",
                        background: isSelected ? "#1D4ED8" : "transparent",
                        userSelect: "none",
                      }}
                      onClick={() => setSelectedWeek(week)}
                    >
                      <span>{weekLabel(week)}</span>
                      <div style={S.weekDots}>
                        {phases.P && <span style={{ ...S.dot, background: DOT_COLORS.P }} />}
                        {phases.D && <span style={{ ...S.dot, background: DOT_COLORS.D }} />}
                        {phases.C && <span style={{ ...S.dot, background: DOT_COLORS.C }} />}
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          );
        })}
      </div>}

      {/* ── main content ─────────────────────────────────────────────────── */}
      <div style={{ ...S.main, ...(isMobile ? { overflowY: "visible" } : {}) }}>

        {/* sticky header - desktop only */}
        {!isMobile && (
          <div style={{ ...S.mainHeader, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
            <div>
              <h1 style={S.weekTitle}>Week {selectedWeek} - {selectedYear}</h1>
              <span style={S.semesterChip}>{currentSem?.label}</span>
            </div>
            <YearSelector year={selectedYear} onChange={changeYear} isMobile={false} />
          </div>
        )}

        {/* mobile week navigation */}
        {isMobile && (
          <div style={{
            position: "sticky", top: "56px", zIndex: 9,
            background: "#fff", borderBottom: "1px solid #E2E8F0",
            padding: "10px 16px", display: "flex", alignItems: "center",
            gap: "8px", flexShrink: 0, flexWrap: "wrap",
          }}>
            <button
              onClick={() => setSelectedWeek(w => Math.max(1, w - 1))}
              disabled={selectedWeek <= 1}
              style={{
                background: "none", border: "1px solid #E2E8F0", borderRadius: "6px",
                padding: "4px 10px", fontSize: "1rem",
                cursor: selectedWeek <= 1 ? "not-allowed" : "pointer",
                opacity: selectedWeek <= 1 ? 0.4 : 1, color: "#1E293B",
              }}
            >←</button>
            <div style={{ flex: 1, textAlign: "center" }}>
              <div style={{ fontSize: "0.875rem", fontWeight: 700, color: "#0C4A6E" }}>
                {currentSem?.label} · {weekLabel(selectedWeek)}
              </div>
            </div>
            <button
              onClick={() => setSelectedWeek(w => Math.min(52, w + 1))}
              disabled={selectedWeek >= 52}
              style={{
                background: "none", border: "1px solid #E2E8F0", borderRadius: "6px",
                padding: "4px 10px", fontSize: "1rem",
                cursor: selectedWeek >= 52 ? "not-allowed" : "pointer",
                opacity: selectedWeek >= 52 ? 0.4 : 1, color: "#1E293B",
              }}
            >→</button>
            <select
              value={currentSem?.label}
              onChange={e => {
                const sem = SEMESTERS.find(s => s.label === e.target.value);
                if (sem) setSelectedWeek(sem.start);
              }}
              style={{
                padding: "4px 8px", border: "1px solid #E2E8F0", borderRadius: "6px",
                fontSize: "0.78rem", color: "#1E293B", background: "#fff",
                cursor: "pointer", fontFamily: "inherit", outline: "none",
              }}
            >
              {SEMESTERS.map(s => (
                <option key={s.label} value={s.label}>{s.label}</option>
              ))}
            </select>
            <div style={{ width: "100%", display: "flex", justifyContent: "center" }}>
              <YearSelector year={selectedYear} onChange={changeYear} isMobile />
            </div>
          </div>
        )}

        {/* filter bar - admin: status + person dropdowns; user: my-tasks toggle */}
        {currentUser?.role === "Admin" && (
          <div style={{
            background: "#fff",
            padding: isMobile ? "10px 16px" : "10px 24px",
            borderBottom: "1px solid #E2E8F0",
            display: "flex",
            flexDirection: isMobile ? "column" : "row",
            alignItems: isMobile ? "stretch" : "center",
            gap: isMobile ? "8px" : "12px",
            flexWrap: isMobile ? "nowrap" : "wrap",
            flexShrink: 0,
            width: "100%",
          }}>

            {/* Row 1: Status + People filters */}
            <div style={isMobile ? { display: "flex", gap: "8px" } : { display: "contents" }}>
              <select
                value={filterStatus}
                onChange={e => setFilterStatus(e.target.value)}
                style={{
                  padding: "0.35rem 0.625rem",
                  border: "1px solid #E2E8F0",
                  borderRadius: "0.4rem",
                  fontSize: "0.8rem",
                  color: "#1E293B",
                  background: "#fff",
                  cursor: "pointer",
                  fontFamily: "inherit",
                  outline: "none",
                  ...(isMobile ? { flex: 1, width: "100%" } : {}),
                }}
              >
                <option value="All Statuses">All Statuses</option>
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
              <select
                value={filterPerson}
                onChange={e => setFilterPerson(e.target.value)}
                style={{
                  padding: "0.35rem 0.625rem",
                  border: "1px solid #E2E8F0",
                  borderRadius: "0.4rem",
                  fontSize: "0.8rem",
                  color: "#1E293B",
                  background: "#fff",
                  cursor: "pointer",
                  fontFamily: "inherit",
                  outline: "none",
                  ...(isMobile ? { flex: 1, width: "100%" } : {}),
                }}
              >
                <option value="">All People</option>
                {allUsers.map(u => (
                  <option key={u.id} value={u.name}>{u.name}</option>
                ))}
              </select>
              {hasAdminFilter && (
                <button
                  onClick={() => { setFilterStatus("All Statuses"); setFilterPerson(""); }}
                  style={{
                    padding: "0.35rem 0.75rem",
                    background: "#F1F5F9",
                    border: "1px solid #E2E8F0",
                    borderRadius: "0.4rem",
                    fontSize: "0.8rem",
                    fontWeight: 500,
                    color: "#475569",
                    cursor: "pointer",
                    fontFamily: "inherit",
                    ...(isMobile ? { fontSize: "11px", padding: "6px 8px", whiteSpace: "nowrap" } : {}),
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>

            {/* Row 2: Recurring + Copy + Print action buttons */}
            <div style={isMobile ? { display: "flex", gap: "8px" } : { display: "contents" }}>
              <button
                onClick={() => setShowRecurringModal(true)}
                style={{
                  background: "#1E293B", color: "white", borderRadius: 6,
                  border: "none", cursor: "pointer", fontFamily: "inherit",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
                  ...(isMobile
                    ? { flex: 1, fontSize: "11px", padding: "6px 4px", fontWeight: 600 }
                    : { padding: "6px 13px", fontSize: 12, fontWeight: 600 }
                  ),
                }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="17 1 21 5 17 9"/>
                  <path d="M3 11V9a4 4 0 0 1 4-4h14"/>
                  <polyline points="7 23 3 19 7 15"/>
                  <path d="M21 13v2a4 4 0 0 1-4 4H3"/>
                </svg>
                {isMobile ? "Recurring" : "Recurring Tasks"}
              </button>
              {copyProgress ? (
                <span style={{
                  fontSize: "12px", color: "#475569", fontWeight: 500,
                  ...(isMobile ? { flex: 1, display: "flex", alignItems: "center", justifyContent: "center" } : {}),
                }}>
                  Copying… week {copyProgress.week} of 17
                </span>
              ) : copySuccess ? (
                <span style={{
                  fontSize: "12px", color: "#059669", fontWeight: 600,
                  ...(isMobile ? { flex: 1, display: "flex", alignItems: "center", justifyContent: "center" } : {}),
                }}>
                  ✅ Copy complete!
                </span>
              ) : (
                <div ref={copyDropdownRef} style={{ position: "relative", ...(isMobile ? { flex: 1 } : {}) }}>
                  <button
                    onClick={() => setShowCopyDropdown(v => !v)}
                    disabled={yearCopy !== null}
                    style={{
                      background: "#1E293B", color: "white", borderRadius: 6,
                      border: "none", cursor: yearCopy ? "not-allowed" : "pointer", opacity: yearCopy ? 0.6 : 1, fontFamily: "inherit",
                      display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
                      width: isMobile ? "100%" : "auto",
                      ...(isMobile
                        ? { fontSize: "11px", padding: "6px 4px", fontWeight: 600 }
                        : { padding: "6px 13px", fontSize: 12, fontWeight: 600 }
                      ),
                    }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                    </svg>
                    Copy Autumn
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <polyline points="6 9 12 15 18 9"/>
                    </svg>
                  </button>
                  {showCopyDropdown && (
                    <div style={{
                      position: "absolute", top: "calc(100% + 4px)", left: 0, zIndex: 100,
                      background: "white", border: "1px solid #E2E8F0", borderRadius: 8,
                      boxShadow: "0 4px 12px rgba(0,0,0,0.1)", minWidth: "190px",
                      overflow: "hidden",
                    }}>
                      {[
                        { label: "Copy Autumn → Spring",            target: "S2"   },
                        { label: "Copy Autumn → Summer",            target: "S3"   },
                        { label: "Copy Autumn → Spring & Summer",   target: "S2S3" },
                      ].map(opt => (
                        <div
                          key={opt.target}
                          onClick={() => { setCopyTarget(opt.target); setShowCopyDropdown(false); setShowCopyConfirm(true); }}
                          style={{ padding: "10px 16px", fontSize: 13, color: "#1E293B", cursor: "pointer" }}
                          onMouseEnter={e => e.currentTarget.style.background = "#F1F5F9"}
                          onMouseLeave={e => e.currentTarget.style.background = "white"}
                        >
                          {opt.label}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {currentUser?.role === "Admin" && YEARS.includes(selectedYear + 1) && (
                yearCopy ? (
                  <span style={{
                    fontSize: "12px", color: "#475569", fontWeight: 500,
                    ...(isMobile ? { flex: 1, display: "flex", alignItems: "center", justifyContent: "center" } : {}),
                  }}>
                    Copying to {yearCopy.target}… week {yearCopy.week} of 52
                  </span>
                ) : yearCopyMessage ? (
                  <span style={{
                    fontSize: "12px", fontWeight: 600,
                    color: yearCopyMessage.warn ? "#B45309" : "#059669",
                    ...(isMobile ? { flex: 1, display: "flex", alignItems: "center", justifyContent: "center" } : {}),
                  }}>
                    {yearCopyMessage.text}
                  </span>
                ) : (
                  <button
                    onClick={() => setShowYearCopyConfirm(true)}
                    disabled={copyProgress !== null}
                    style={{
                      background: "#1E293B", color: "white", borderRadius: 6,
                      border: "none", fontFamily: "inherit",
                      cursor: copyProgress ? "not-allowed" : "pointer", opacity: copyProgress ? 0.6 : 1,
                      display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
                      ...(isMobile
                        ? { flex: 1, fontSize: "11px", padding: "6px 4px", fontWeight: 600 }
                        : { padding: "6px 13px", fontSize: 12, fontWeight: 600 }
                      ),
                    }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                    </svg>
                    {isMobile ? `To ${selectedYear + 1}` : `Copy to ${selectedYear + 1}`}
                  </button>
                )
              )}
              <button
                onClick={onTogglePrintView}
                style={{
                  background: "#1E293B", color: "white", borderRadius: 6,
                  border: "none", cursor: "pointer", fontFamily: "inherit",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
                  ...(isMobile
                    ? { flex: 1, fontSize: "11px", padding: "6px 4px", fontWeight: 600 }
                    : { padding: "6px 13px", fontSize: 12, fontWeight: 600 }
                  ),
                }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="6 9 6 2 18 2 18 9"/>
                  <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                  <rect x="6" y="14" width="12" height="8"/>
                </svg>
                Print
              </button>
            </div>

            {/* Row 3: Edit mode toggle, right-aligned */}
            <div style={isMobile ? { display: "flex", justifyContent: "flex-end" } : { display: "contents" }}>
              <div
                onClick={() => setEditMode(v => !v)}
                style={{ marginLeft: isMobile ? 0 : "auto", display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}
              >
                <span style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Edit Mode</span>
                <div style={{
                  width: "36px", height: "20px", borderRadius: "10px",
                  background: editMode ? "#1D4ED8" : "#CBD5E1",
                  position: "relative", transition: "background 0.2s", cursor: "pointer",
                }}>
                  <div style={{
                    position: "absolute", top: "2px",
                    left: editMode ? "18px" : "2px",
                    width: "16px", height: "16px", borderRadius: "50%",
                    background: "#fff", transition: "left 0.2s",
                  }} />
                </div>
              </div>
            </div>

          </div>
        )}

        {currentUser?.role !== "Admin" && (
          <div style={{
            background: "#fff",
            padding: "10px 24px",
            borderBottom: "1px solid #E2E8F0",
            display: "flex",
            alignItems: "center",
            gap: "12px",
            flexShrink: 0,
          }}>
            <div
              style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}
              onClick={() => setMyTasksOnly(v => !v)}
            >
              <span style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>My Tasks Only</span>
              <div style={{
                width: "36px", height: "20px", borderRadius: "10px",
                background: myTasksOnly ? "#1D4ED8" : "#CBD5E1",
                position: "relative", transition: "background 0.2s", cursor: "pointer",
              }}>
                <div style={{
                  position: "absolute", top: "2px",
                  left: myTasksOnly ? "18px" : "2px",
                  width: "16px", height: "16px", borderRadius: "50%",
                  background: "#fff", transition: "left 0.2s",
                }} />
              </div>
            </div>
          </div>
        )}

        {/* error banner */}
        {error && (
          <div style={S.errorBanner}>
            <span>{error}</span>
            <button
              onClick={() => fetchTasks(selectedWeek)}
              style={{
                background: "none", border: "none", color: "#DC2626",
                cursor: "pointer", fontWeight: 600, padding: 0,
                textDecoration: "underline", fontFamily: "inherit", fontSize: "0.875rem",
              }}
            >
              Retry
            </button>
          </div>
        )}

        {/* columns or loading */}
        {loading ? (
          <div style={S.loadingArea}>
            <Spinner size="1.5rem" />
            <span>Loading tasks…</span>
          </div>
        ) : (
          <div style={{ ...S.columnsWrap, ...(isMobile ? { gridTemplateColumns: "1fr", padding: "0.75rem" } : {}) }}>
            {PHASES.map(({ key, label, color }) => (
              <PhaseColumn
                key={key}
                phase={key}
                label={label}
                color={color}
                tasks={applyFilters(tasks[key])}
                canEdit={canEdit}
                currentUser={currentUser}
                updatingId={updatingId}
                onStatusUpdate={handleStatusUpdate}
                onAddTask={() => setTaskForm({ open: true, phase: key })}
                onEditTask={task => setEditModal({ open: true, task })}
                onDeleteTask={task => handleTaskDelete(task, key)}
                onReorder={handleReorder}
                onCardClick={handleCardClick}
              />
            ))}
          </div>
        )}

        {/* sticky bottom nav */}
        <div style={S.bottomNav}>
          <button
            style={{ ...S.navBtn, ...(selectedWeek <= 1 ? S.navBtnDisabled : {}) }}
            onClick={() => setSelectedWeek(w => Math.max(1, w - 1))}
            disabled={selectedWeek <= 1}
          >
            ← Previous Week
          </button>
          <span style={{ fontSize: "0.78rem", color: "#94A3B8", fontWeight: 500 }}>
            Week {selectedWeek} of 52
          </span>
          <button
            style={{ ...S.navBtn, ...(selectedWeek >= 52 ? S.navBtnDisabled : {}) }}
            onClick={() => setSelectedWeek(w => Math.min(52, w + 1))}
            disabled={selectedWeek >= 52}
          >
            Next Week →
          </button>
        </div>
      </div>

      {/* task create modal */}
      {taskForm.open && (
        <TaskForm
          weekNumber={selectedWeek}
          year={selectedYear}
          phase={taskForm.phase}
          currentUser={currentUser}
          onClose={() => setTaskForm({ open: false, phase: null })}
          onTaskCreated={handleTaskCreated}
        />
      )}

      {/* task edit modal */}
      {editModal.open && (
        <TaskEditForm
          task={editModal.task}
          onClose={() => setEditModal({ open: false, task: null })}
          onTaskUpdated={handleTaskUpdated}
        />
      )}

      {/* task detail modal */}
      {selectedTask && (() => {
        const phaseInfo = PHASES.find(p => p.key === selectedTask.phase) || PHASES[0];
        return (
          <TaskDetailModal
            task={selectedTask}
            currentUser={currentUser}
            onClose={() => setSelectedTask(null)}
            onStatusChange={handleDetailStatusChange}
            phaseConfig={{ color: phaseInfo.color, label: phaseInfo.label }}
          />
        );
      })()}

      {/* delete confirm modal */}
      {confirmModal && (
        <ConfirmModal
          title="Delete Task"
          message="This action cannot be undone. The task will be permanently removed."
          confirmLabel="Delete"
          confirmColor="#DC2626"
          onConfirm={confirmTaskDelete}
          onClose={() => setConfirmModal(null)}
        />
      )}

      {/* copy semester confirm modal */}
      {showCopyConfirm && (
        <ConfirmModal
          title={
            copyTarget === "S2" ? "Copy Autumn to Spring" :
            copyTarget === "S3" ? "Copy Autumn to Summer" :
            "Copy Autumn to Spring & Summer"
          }
          message={`Copy all Autumn task titles and descriptions into ${
            copyTarget === "S2" ? "Spring" :
            copyTarget === "S3" ? "Summer" :
            "Spring and Summer"
          } in ${selectedYear}. Due dates and assignees will not be copied. Existing tasks will not be affected.`}
          confirmLabel="Copy"
          confirmColor="#0C4A6E"
          onConfirm={() => handleCopyToSem23(copyTarget)}
          onClose={() => setShowCopyConfirm(false)}
        />
      )}

      {/* copy year confirm modal */}
      {showYearCopyConfirm && (
        <ConfirmModal
          title={`Copy ${selectedYear} to ${selectedYear + 1}`}
          message={`This will copy the title, description and phase of every task in ${selectedYear} into the same weeks of ${selectedYear + 1}. Due dates, assignees and CC are not copied, status is reset to Not Started, and no emails are sent. Tasks that already exist in ${selectedYear + 1} (same week, phase and title) are skipped, so it is safe to run again.`}
          confirmLabel="Copy"
          confirmColor="#0C4A6E"
          onConfirm={handleCopyYear}
          onClose={() => setShowYearCopyConfirm(false)}
        />
      )}

      {/* recurring tasks modal */}
      {showRecurringModal && (
        <RecurringTaskModal
          currentUser={currentUser}
          year={selectedYear}
          onClose={() => setShowRecurringModal(false)}
          onComplete={handleRecurringComplete}
        />
      )}
    </div>
  );
}
