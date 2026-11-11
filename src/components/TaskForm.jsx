import { useState, useEffect } from "react";
import axios from "axios";
import { API_URL } from "../auth/authConfig";
import { useIsMobile } from "../hooks/useIsMobile";

const PHASE_COLORS = { P: "#C2622D", D: "#2E6FA3", C: "#3A7D5B" };
const PHASE_LABELS = { P: "Plan", D: "Deliver", C: "Close" };

// ── styles ────────────────────────────────────────────────────────────────────
const S = {
  backdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(15, 23, 42, 0.5)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
    padding: "1rem",
  },
  modal: {
    background: "#fff",
    borderRadius: "0.875rem",
    boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
    width: "100%",
    maxWidth: "540px",
    maxHeight: "90vh",
    display: "flex",
    flexDirection: "column",
    fontFamily: "'Segoe UI', system-ui, sans-serif",
    overflow: "hidden",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "1.25rem 1.5rem",
    borderBottom: "1px solid #E2E8F0",
    flexShrink: 0,
  },
  headerLeft: { display: "flex", alignItems: "center", gap: "0.75rem" },
  headerTitle: {
    fontSize: "1rem",
    fontWeight: 700,
    color: "#0C4A6E",
    margin: 0,
  },
  closeBtn: {
    background: "none",
    border: "none",
    cursor: "pointer",
    color: "#94A3B8",
    fontSize: "1.25rem",
    lineHeight: 1,
    padding: "0.25rem",
    borderRadius: "0.375rem",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    padding: "1.5rem",
    overflowY: "auto",
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: "1.1rem",
  },
  formGroup: { display: "flex", flexDirection: "column", gap: "0.35rem" },
  label: { fontSize: "0.78rem", fontWeight: 600, color: "#475569" },
  required: { color: "#DC2626", marginLeft: "0.1rem" },
  input: {
    padding: "0.55rem 0.75rem",
    border: "1px solid #CBD5E1",
    borderRadius: "0.5rem",
    fontSize: "0.875rem",
    color: "#1E293B",
    background: "#fff",
    width: "100%",
    boxSizing: "border-box",
    outline: "none",
    fontFamily: "inherit",
  },
  inputError: {
    border: "1px solid #FCA5A5",
    background: "#FFF5F5",
  },
  textarea: {
    padding: "0.55rem 0.75rem",
    border: "1px solid #CBD5E1",
    borderRadius: "0.5rem",
    fontSize: "0.875rem",
    color: "#1E293B",
    background: "#fff",
    width: "100%",
    boxSizing: "border-box",
    outline: "none",
    resize: "vertical",
    minHeight: "90px",
    fontFamily: "inherit",
  },
  errorText: {
    fontSize: "0.78rem",
    color: "#DC2626",
    marginTop: "0.1rem",
  },
  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "0.35rem 0.75rem",
    borderRadius: "9999px",
    fontSize: "0.8rem",
    fontWeight: 600,
    background: "#F1F5F9",
    color: "#64748B",
    border: "1px solid #E2E8F0",
    width: "fit-content",
  },
  assigneeList: {
    border: "1px solid #E2E8F0",
    borderRadius: "0.5rem",
    overflow: "hidden",
    maxHeight: "200px",
    overflowY: "auto",
  },
  assigneeItem: {
    display: "flex",
    alignItems: "center",
    gap: "0.75rem",
    padding: "0.6rem 0.875rem",
    borderBottom: "1px solid #F1F5F9",
    cursor: "pointer",
  },
  assigneeInfo: { flex: 1, minWidth: 0 },
  assigneeName: {
    fontSize: "0.875rem",
    fontWeight: 500,
    color: "#1E293B",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  assigneeEmail: {
    fontSize: "0.75rem",
    color: "#64748B",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  checkbox: { width: "1rem", height: "1rem", cursor: "pointer", flexShrink: 0, accentColor: "#0C4A6E" },
  spinnerWrap: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "2rem",
    color: "#94A3B8",
    fontSize: "0.875rem",
    gap: "0.6rem",
  },
  footer: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "0.625rem",
    padding: "1rem 1.5rem",
    borderTop: "1px solid #E2E8F0",
    flexShrink: 0,
  },
  cancelBtn: {
    padding: "0.55rem 1.25rem",
    background: "#F1F5F9",
    color: "#64748B",
    border: "1px solid #E2E8F0",
    borderRadius: "0.5rem",
    fontSize: "0.875rem",
    fontWeight: 500,
    cursor: "pointer",
  },
  submitBtn: {
    padding: "0.55rem 1.25rem",
    background: "#0C4A6E",
    color: "#fff",
    border: "none",
    borderRadius: "0.5rem",
    fontSize: "0.875rem",
    fontWeight: 600,
    cursor: "pointer",
  },
  submitBtnDisabled: {
    opacity: 0.65,
    cursor: "not-allowed",
  },
  submitError: {
    padding: "0.75rem 1rem",
    background: "#FEF2F2",
    border: "1px solid #FECACA",
    borderRadius: "0.5rem",
    color: "#DC2626",
    fontSize: "0.8rem",
  },
};

// ── Spinner ───────────────────────────────────────────────────────────────────
function Spinner() {
  return (
    <span
      style={{
        display: "inline-block",
        width: "1rem",
        height: "1rem",
        border: "2px solid #CBD5E1",
        borderTopColor: "#0C4A6E",
        borderRadius: "50%",
        animation: "pdc-spin 0.7s linear infinite",
      }}
    />
  );
}

// ── PhaseTag ──────────────────────────────────────────────────────────────────
function PhaseTag({ phase }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "0.2rem 0.65rem",
        borderRadius: "9999px",
        fontSize: "0.75rem",
        fontWeight: 700,
        background: PHASE_COLORS[phase] + "22",
        color: PHASE_COLORS[phase],
        border: `1px solid ${PHASE_COLORS[phase]}44`,
      }}
    >
      {PHASE_LABELS[phase]}
    </span>
  );
}

// ── TaskForm ──────────────────────────────────────────────────────────────────
export default function TaskForm({ weekNumber, year, phase, currentUser, onClose, onTaskCreated }) {
  const [title, setTitle]             = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate]         = useState("");
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [ccUsers, setCcUsers]         = useState([]);
  const [ccSearch, setCcSearch]       = useState("");

  const [users, setUsers]             = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError]   = useState(null);

  const [errors, setErrors]           = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting]   = useState(false);
  const isMobile = useIsMobile();

  // inject spin keyframe once
  useEffect(() => {
    if (document.getElementById("pdc-spin-style")) return;
    const style = document.createElement("style");
    style.id = "pdc-spin-style";
    style.textContent = "@keyframes pdc-spin { to { transform: rotate(360deg); } }";
    document.head.appendChild(style);
  }, []);

  // fetch active users
  useEffect(() => {
    async function load() {
      try {
        const { data } = await axios.get(`${API_URL}/users`);
        setUsers(data.filter(u => u.active).sort((a, b) => a.name.localeCompare(b.name)));
      } catch {
        setUsersError("Failed to load users.");
      } finally {
        setUsersLoading(false);
      }
    }
    load();
  }, []);

  function toggleAssignee(userId) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(userId) ? next.delete(userId) : next.add(userId);
      return next;
    });
  }

  function toggleCc(user) {
    setCcUsers(prev =>
      prev.some(u => u.id === user.id)
        ? prev.filter(u => u.id !== user.id)
        : [...prev, user]
    );
  }

  function handleClose() {
    setCcUsers([]);
    setCcSearch("");
    onClose();
  }

  function validate() {
    const e = {};
    if (!title.trim()) e.title = "Title is required.";
    if (!dueDate)      e.dueDate = "Due date is required.";
    return e;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError(null);
    const e2 = validate();
    if (Object.keys(e2).length) { setErrors(e2); return; }
    setErrors({});

    const assignees = users
      .filter(u => selectedIds.has(u.id))
      .map(({ id, name, email }) => ({ id, name, email }));

    setSubmitting(true);
    try {
      const { data } = await axios.post(`${API_URL}/tasks`, {
        weekNumber,
        year: Number(year),
        phase,
        title: title.trim(),
        description: description.trim(),
        dueDate,
        assignees,
        cc: ccUsers.map(u => ({ id: u.id, name: u.name, email: u.email })),
        createdBy: {
          id: currentUser.id,
          name: currentUser.name,
          email: currentUser.email,
        },
      });
      onTaskCreated(data);
      handleClose();
    } catch (err) {
      console.error("Task creation error:", err);
      if (err.response?.data?.id) {
        onTaskCreated(err.response.data);
        handleClose();
      } else {
        setSubmitError("Failed to create task. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  // close on backdrop click
  function handleBackdropClick(e) {
    if (e.target === e.currentTarget) handleClose();
  }

  const filteredUsers = users
    .filter(user => {
      if (selectedIds.has(user.id)) return true;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return user.name.toLowerCase().includes(q) || user.email.toLowerCase().includes(q);
    })
    .sort((a, b) => (selectedIds.has(b.id) ? 1 : 0) - (selectedIds.has(a.id) ? 1 : 0));

  const ccCandidates = users.filter(u => !selectedIds.has(u.id));
  const filteredCcUsers = ccCandidates
    .filter(user => {
      if (ccUsers.some(u => u.id === user.id)) return true;
      if (!ccSearch.trim()) return true;
      const q = ccSearch.trim().toLowerCase();
      return user.name.toLowerCase().includes(q) || user.email.toLowerCase().includes(q);
    })
    .sort((a, b) => (ccUsers.some(u => u.id === b.id) ? 1 : 0) - (ccUsers.some(u => u.id === a.id) ? 1 : 0));

  return (
    <div style={{ ...S.backdrop, ...(isMobile ? { padding: 0 } : {}) }} onClick={handleBackdropClick}>
      <div style={{ ...S.modal, ...(isMobile ? { maxWidth: "100%", maxHeight: "100%", height: "100%", borderRadius: 0 } : {}) }} role="dialog" aria-modal="true" aria-label="New Task">
        {/* header */}
        <div style={S.header}>
          <div style={S.headerLeft}>
            <h2 style={S.headerTitle}>New Task</h2>
            <PhaseTag phase={phase} />
            <span style={{ fontSize: "0.8rem", color: "#94A3B8" }}>Week {weekNumber}</span>
          </div>
          <button style={S.closeBtn} onClick={handleClose} aria-label="Close">✕</button>
        </div>

        {/* body */}
        <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
          <div style={S.body}>
            {/* title */}
            <div style={S.formGroup}>
              <label style={S.label}>
                Title<span style={S.required}>*</span>
              </label>
              <input
                style={{ ...S.input, ...(errors.title ? S.inputError : {}), ...(isMobile ? { fontSize: "16px" } : {}) }}
                placeholder="Task title"
                value={title}
                onChange={e => { setTitle(e.target.value); setErrors(prev => ({ ...prev, title: undefined })); }}
                autoFocus
              />
              {errors.title && <span style={S.errorText}>{errors.title}</span>}
            </div>

            {/* description */}
            <div style={S.formGroup}>
              <label style={S.label}>Description</label>
              <textarea
                style={{ ...S.textarea, ...(isMobile ? { fontSize: "16px" } : {}) }}
                placeholder="Optional - add context or instructions"
                value={description}
                onChange={e => setDescription(e.target.value)}
              />
            </div>

            {/* due date */}
            <div style={S.formGroup}>
              <label style={S.label}>
                Due Date<span style={S.required}>*</span>
              </label>
              <input
                type="date"
                style={{ ...S.input, ...(errors.dueDate ? S.inputError : {}), ...(isMobile ? { fontSize: "16px" } : {}) }}
                value={dueDate}
                onChange={e => { setDueDate(e.target.value); setErrors(prev => ({ ...prev, dueDate: undefined })); }}
              />
              {errors.dueDate && <span style={S.errorText}>{errors.dueDate}</span>}
            </div>

            {/* assignees */}
            <div style={S.formGroup}>
              <label style={S.label}>
                Assignees
                {selectedIds.size > 0 && (
                  <span style={{ fontWeight: 400, color: "#0C4A6E", marginLeft: "0.4rem" }}>
                    ({selectedIds.size} selected)
                  </span>
                )}
              </label>
              {!usersLoading && !usersError && users.length > 0 && (
                <input
                  type="text"
                  placeholder="Search by name or email..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "6px 10px",
                    border: "1px solid #E2E8F0",
                    borderRadius: 6,
                    fontSize: isMobile ? "16px" : 13,
                    marginBottom: 8,
                    outline: "none",
                    boxSizing: "border-box",
                    fontFamily: "inherit",
                  }}
                />
              )}
              <div style={S.assigneeList}>
                {usersLoading ? (
                  <div style={S.spinnerWrap}>
                    <Spinner /> Loading users…
                  </div>
                ) : usersError ? (
                  <div style={{ ...S.spinnerWrap, color: "#DC2626" }}>{usersError}</div>
                ) : users.length === 0 ? (
                  <div style={S.spinnerWrap}>No active users found.</div>
                ) : (
                  filteredUsers.map((user, idx) => {
                    const checked = selectedIds.has(user.id);
                    return (
                      <label
                        key={user.id}
                        style={{
                          ...S.assigneeItem,
                          ...(idx === filteredUsers.length - 1 ? { borderBottom: "none" } : {}),
                          background: checked ? "#EFF6FF" : "transparent",
                        }}
                      >
                        <input
                          type="checkbox"
                          style={S.checkbox}
                          checked={checked}
                          onChange={() => toggleAssignee(user.id)}
                        />
                        <div style={S.assigneeInfo}>
                          <div style={S.assigneeName}>{user.name}</div>
                          <div style={S.assigneeEmail}>{user.email}</div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* cc */}
            <div style={S.formGroup}>
              <label style={S.label}>
                CC
                {ccUsers.length > 0 && (
                  <span style={{ fontWeight: 400, color: "#0C4A6E", marginLeft: "0.4rem" }}>
                    ({ccUsers.length} selected)
                  </span>
                )}
              </label>
              <span style={{ fontSize: "0.72rem", color: "#94A3B8", marginTop: "-0.2rem" }}>
                (optional - will receive a copy of the assignment email)
              </span>
              {!usersLoading && !usersError && ccCandidates.length > 0 && (
                <input
                  type="text"
                  placeholder="Search by name or email..."
                  value={ccSearch}
                  onChange={e => setCcSearch(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "6px 10px",
                    border: "1px solid #E2E8F0",
                    borderRadius: 6,
                    fontSize: isMobile ? "16px" : 13,
                    marginBottom: 8,
                    outline: "none",
                    boxSizing: "border-box",
                    fontFamily: "inherit",
                  }}
                />
              )}
              <div style={S.assigneeList}>
                {usersLoading ? (
                  <div style={S.spinnerWrap}>
                    <Spinner /> Loading users…
                  </div>
                ) : usersError ? (
                  <div style={{ ...S.spinnerWrap, color: "#DC2626" }}>{usersError}</div>
                ) : ccCandidates.length === 0 ? (
                  <div style={S.spinnerWrap}>No users available.</div>
                ) : (
                  filteredCcUsers.map((user, idx) => {
                    const checked = ccUsers.some(u => u.id === user.id);
                    return (
                      <label
                        key={user.id}
                        style={{
                          ...S.assigneeItem,
                          ...(idx === filteredCcUsers.length - 1 ? { borderBottom: "none" } : {}),
                          background: checked ? "#EFF6FF" : "transparent",
                        }}
                      >
                        <input
                          type="checkbox"
                          style={S.checkbox}
                          checked={checked}
                          onChange={() => toggleCc(user)}
                        />
                        <div style={S.assigneeInfo}>
                          <div style={S.assigneeName}>{user.name}</div>
                          <div style={S.assigneeEmail}>{user.email}</div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* status (read-only) */}
            <div style={S.formGroup}>
              <label style={S.label}>Status</label>
              <div style={S.statusBadge}>Not Started</div>
            </div>

            {/* submit error */}
            {submitError && <div style={S.submitError}>{submitError}</div>}
          </div>

          {/* footer */}
          <div style={S.footer}>
            <button type="button" style={S.cancelBtn} onClick={handleClose} disabled={submitting}>
              Cancel
            </button>
            <button
              type="submit"
              style={{ ...S.submitBtn, ...(submitting ? S.submitBtnDisabled : {}) }}
              disabled={submitting}
            >
              {submitting ? "Creating…" : "Create Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
