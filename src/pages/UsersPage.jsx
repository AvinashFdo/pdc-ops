import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { API_URL } from "../auth/authConfig";
import { useIsMobile } from "../hooks/useIsMobile";
import ConfirmModal from "../components/ConfirmModal";
import { YEARS } from "../constants/years";

// ── email domain options ────────────────────────────────────────────────────────
const EMAIL_DOMAINS = [
  "@nexteducationgroup.com",
  "@fac.nexteducationgroup.com",
  "@leadershiplab.me",
  "@londonmet.next.lk",
];

// ── avatar helpers ────────────────────────────────────────────────────────────
const AVATAR_PALETTE = ["#0C4A6E", "#2E6FA3", "#C2622D", "#3A7D5B", "#7C3AED", "#BE185D"];

function getInitials(name) {
  const parts = name.trim().split(/\s+/);
  return parts.length === 1
    ? parts[0][0].toUpperCase()
    : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function avatarColor(name) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) & 0xffff;
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length];
}

// ── static styles ─────────────────────────────────────────────────────────────
const S = {
  page: {
    padding: "2rem",
    background: "#F1F5F9",
    minHeight: "100vh",
    fontFamily: "'Segoe UI', system-ui, sans-serif",
  },
  pageTitle: {
    fontSize: "1.5rem",
    fontWeight: 700,
    color: "#0C4A6E",
    margin: "0 0 0.25rem",
  },
  pageSubtitle: { fontSize: "0.875rem", color: "#64748B", margin: 0 },
  card: {
    background: "#fff",
    borderRadius: "0.75rem",
    boxShadow: "0 1px 4px rgba(0,0,0,0.07)",
    overflow: "hidden",
    marginBottom: "1.5rem",
  },
  cardHead: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0.875rem 1.5rem",
    borderBottom: "1px solid #E2E8F0",
  },
  cardTitle: { fontWeight: 600, fontSize: "0.9rem", color: "#0C4A6E" },
  pill: {
    background: "#EFF6FF",
    color: "#2563EB",
    borderRadius: "9999px",
    padding: "0.15rem 0.6rem",
    fontSize: "0.75rem",
    fontWeight: 600,
  },
  sectionLabel: {
    padding: "0.4rem 1.5rem",
    background: "#F8FAFC",
    borderBottom: "1px solid #F1F5F9",
    fontSize: "0.7rem",
    fontWeight: 700,
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: "0.06em",
  },
  row: {
    display: "flex",
    alignItems: "center",
    gap: "0.875rem",
    padding: "0.75rem 1.5rem",
    borderBottom: "1px solid #F1F5F9",
  },
  avatar: {
    width: "2.25rem",
    height: "2.25rem",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#fff",
    fontWeight: 700,
    fontSize: "0.8rem",
    flexShrink: 0,
    userSelect: "none",
  },
  userInfo: { flex: 1, minWidth: 0 },
  userName: {
    fontWeight: 600,
    fontSize: "0.875rem",
    color: "#1E293B",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  userEmail: {
    fontSize: "0.78rem",
    color: "#64748B",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  actions: { display: "flex", gap: "0.4rem", flexShrink: 0 },
  empty: {
    padding: "2.5rem",
    textAlign: "center",
    color: "#94A3B8",
    fontSize: "0.875rem",
  },
  // form
  form: {
    padding: "1.25rem 1.5rem 1.5rem",
    display: "grid",
    gridTemplateColumns: "1fr 1.2fr auto auto",
    gap: "0.75rem",
    alignItems: "end",
  },
  formGroup: { display: "flex", flexDirection: "column", gap: "0.35rem" },
  label: { fontSize: "0.78rem", fontWeight: 600, color: "#475569" },
  input: {
    padding: "0.5rem 0.7rem",
    border: "1px solid #CBD5E1",
    borderRadius: "0.5rem",
    fontSize: "0.875rem",
    color: "#1E293B",
    background: "#fff",
    width: "100%",
    boxSizing: "border-box",
    outline: "none",
  },
  inputLeft: {
    padding: "0.5rem 0.7rem",
    border: "1px solid #CBD5E1",
    borderRadius: "0.5rem 0 0 0.5rem",
    borderRight: "none",
    fontSize: "0.875rem",
    color: "#1E293B",
    background: "#fff",
    flex: 1,
    minWidth: 0,
    outline: "none",
  },
  emailSuffix: {
    padding: "0.5rem 0.6rem",
    background: "#F1F5F9",
    border: "1px solid #CBD5E1",
    borderLeft: "none",
    borderRadius: "0 0.5rem 0.5rem 0",
    fontSize: "0.78rem",
    color: "#64748B",
    whiteSpace: "nowrap",
    flexShrink: 0,
  },
  select: {
    padding: "0.5rem 0.7rem",
    border: "1px solid #CBD5E1",
    borderRadius: "0.5rem",
    fontSize: "0.875rem",
    color: "#1E293B",
    background: "#fff",
    width: "100%",
    cursor: "pointer",
  },
  addBtn: {
    padding: "0.5rem 1.25rem",
    background: "#0C4A6E",
    color: "#fff",
    border: "none",
    borderRadius: "0.5rem",
    fontSize: "0.875rem",
    fontWeight: 600,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  formError: {
    gridColumn: "1 / -1",
    fontSize: "0.8rem",
    color: "#DC2626",
    marginTop: "-0.25rem",
  },
  // inline edit
  editInput: {
    padding: "0.3rem 0.5rem",
    border: "1px solid #CBD5E1",
    borderRadius: "0.375rem",
    fontSize: "0.875rem",
    color: "#1E293B",
    outline: "none",
    width: "180px",
  },
  editSelect: {
    padding: "0.3rem 0.5rem",
    border: "1px solid #CBD5E1",
    borderRadius: "0.375rem",
    fontSize: "0.875rem",
    color: "#1E293B",
    background: "#fff",
    cursor: "pointer",
  },
  editEmail: { flex: 1, fontSize: "0.78rem", color: "#64748B", minWidth: 0 },
  // error banner
  errorBanner: {
    padding: "0.875rem 1rem",
    background: "#FEF2F2",
    border: "1px solid #FECACA",
    borderRadius: "0.5rem",
    color: "#DC2626",
    fontSize: "0.875rem",
    marginBottom: "1.25rem",
    display: "flex",
    alignItems: "center",
    gap: "0.75rem",
  },
};

// ── dynamic style helpers ─────────────────────────────────────────────────────
function badge(role) {
  return {
    display: "inline-flex",
    alignItems: "center",
    padding: "0.2rem 0.65rem",
    borderRadius: "9999px",
    fontSize: "0.72rem",
    fontWeight: 700,
    flexShrink: 0,
    background: role === "Admin" ? "#FEF3C7" : "#EFF6FF",
    color: role === "Admin" ? "#D97706" : "#2563EB",
  };
}

const BTN_VARIANTS = {
  edit:    { background: "#EFF6FF", color: "#2563EB",  border: "1px solid #BFDBFE" },
  disable: { background: "#FFF7ED", color: "#C2622D",  border: "1px solid #FED7AA" },
  enable:  { background: "#F0FDF4", color: "#3A7D5B",  border: "1px solid #BBF7D0" },
  remove:  { background: "#FEF2F2", color: "#DC2626",  border: "1px solid #FECACA" },
  save:    { background: "#0C4A6E", color: "#fff",     border: "1px solid transparent" },
  cancel:  { background: "#F1F5F9", color: "#64748B",  border: "1px solid #E2E8F0" },
};

function btn(variant) {
  return {
    ...BTN_VARIANTS[variant],
    padding: "0.35rem 0.7rem",
    borderRadius: "0.375rem",
    fontSize: "0.78rem",
    fontWeight: 500,
    cursor: "pointer",
  };
}

// ── component ─────────────────────────────────────────────────────────────────
export default function UsersPage() {
  const isMobile = useIsMobile();
  const [users, setUsers]           = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [editingId, setEditingId]   = useState(null);
  const [editForm, setEditForm]     = useState({ name: "", role: "User" });
  const [form, setForm]             = useState({ name: "", emailUsername: "", role: "User" });
  const [domain, setDomain]         = useState("@nexteducationgroup.com");
  const [formError, setFormError]   = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null);
  const [defaultYear, setDefaultYear]       = useState(null);
  const [settingLoading, setSettingLoading] = useState(true);
  const [settingSaving, setSettingSaving]   = useState(false);
  const [settingMsg, setSettingMsg]         = useState(null); // { text, error }
  const settingTimerRef = useRef(null);

  useEffect(() => { fetchUsers(); }, []);

  // load the saved default year; nothing is saved until the admin changes it
  useEffect(() => {
    let cancelled = false;
    const current = new Date().getFullYear();
    const fallback = YEARS.includes(current) ? current : 2026;
    axios.get(`${API_URL}/settings/default-year`)
      .then(({ data }) => {
        if (cancelled) return;
        setDefaultYear(YEARS.includes(data?.year) ? data.year : fallback);
      })
      .catch(() => {
        if (cancelled) return;
        setDefaultYear(fallback);
        setSettingMsg({ text: "Could not load the saved default year.", error: true });
      })
      .finally(() => { if (!cancelled) setSettingLoading(false); });
    return () => { cancelled = true; clearTimeout(settingTimerRef.current); };
  }, []);

  async function handleDefaultYearChange(value) {
    const next = Number(value);
    const previous = defaultYear;
    clearTimeout(settingTimerRef.current);
    setDefaultYear(next);
    setSettingSaving(true);
    setSettingMsg(null);
    try {
      await axios.put(`${API_URL}/settings/default-year`, { year: next });
      setSettingMsg({ text: "Saved", error: false });
      settingTimerRef.current = setTimeout(() => setSettingMsg(null), 2000);
    } catch {
      setDefaultYear(previous);
      setSettingMsg({ text: "Failed to save. Please try again.", error: true });
    } finally {
      setSettingSaving(false);
    }
  }

  async function fetchUsers() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API_URL}/users`);
      setUsers(data);
    } catch {
      setError("Failed to load users.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAddUser(e) {
    e.preventDefault();
    setFormError(null);
    const { name, emailUsername, role } = form;
    if (!name.trim())          return setFormError("Full name is required.");
    if (!emailUsername.trim()) return setFormError("Email username is required.");
    setSubmitting(true);
    try {
      const { data } = await axios.post(`${API_URL}/users`, {
        name: name.trim(),
        email: `${emailUsername.trim().toLowerCase()}${domain}`,
        role,
      });
      setUsers(prev => [data, ...prev]);
      setForm({ name: "", emailUsername: "", role: "User" });
      setDomain("@nexteducationgroup.com");
    } catch {
      setFormError("Failed to add user. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(user) {
    try {
      const { data } = await axios.put(`${API_URL}/users/${user.id}`, { active: !user.active });
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, ...data } : u));
    } catch {
      alert("Failed to update user status.");
    }
  }

  function handleRemove(user) {
    setConfirmModal({ userId: user.id, userName: user.name });
  }

  async function confirmUserRemove() {
    const { userId } = confirmModal;
    setConfirmModal(null);
    try {
      await axios.delete(`${API_URL}/users/${userId}`);
      setUsers(prev => prev.filter(u => u.id !== userId));
    } catch {
      alert("Failed to remove user.");
    }
  }

  function startEdit(user) {
    setEditingId(user.id);
    setEditForm({ name: user.name, role: user.role });
  }

  function cancelEdit() {
    setEditingId(null);
  }

  async function saveEdit(user) {
    if (!editForm.name.trim()) return;
    try {
      const { data } = await axios.put(`${API_URL}/users/${user.id}`, {
        name: editForm.name.trim(),
        role: editForm.role,
      });
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, ...data } : u));
      cancelEdit();
    } catch {
      alert("Failed to save changes.");
    }
  }

  const activeUsers   = [...users.filter(u => u.active)].sort((a, b) => a.name.localeCompare(b.name));
  const inactiveUsers = [...users.filter(u => !u.active)].sort((a, b) => a.name.localeCompare(b.name));

  // ── loading ──────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ ...S.page, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", color: "#64748B" }}>
          <div style={{ fontSize: "2rem", marginBottom: "0.75rem", opacity: 0.4 }}>⟳</div>
          <div style={{ fontSize: "0.95rem" }}>Loading users…</div>
        </div>
      </div>
    );
  }

  // ── render ───────────────────────────────────────────────────────────────────
  return (
    <div style={{ ...S.page, padding: isMobile ? "1rem" : "2rem" }}>
      {/* header */}
      <div style={{ marginBottom: "1.5rem" }}>
        <h1 style={S.pageTitle}>User Management</h1>
        <p style={S.pageSubtitle}>
          {activeUsers.length} active · {inactiveUsers.length} disabled
        </p>
      </div>

      {/* error banner */}
      {error && (
        <div style={S.errorBanner}>
          <span>{error}</span>
          <button
            onClick={fetchUsers}
            style={{ background: "none", border: "none", cursor: "pointer", color: "#DC2626", fontWeight: 600, padding: 0, textDecoration: "underline" }}
          >
            Retry
          </button>
        </div>
      )}

      {/* app settings card */}
      <div style={{ ...S.card, border: "1px solid #E2E8F0" }}>
        <div style={S.cardHead}>
          <span style={S.cardTitle}>App Settings</span>
        </div>
        <div style={{
          padding: "1rem 1.5rem",
          display: "flex",
          gap: "1rem",
          ...(isMobile
            ? { flexDirection: "column", alignItems: "stretch" }
            : { alignItems: "center", justifyContent: "space-between" }),
        }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: "0.875rem", fontWeight: 600, color: "#1E293B" }}>Default Year</div>
            <div style={{ fontSize: "0.78rem", color: "#64748B", marginTop: "0.2rem" }}>
              Year shown when users open the app. Users can still switch years during their session.
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexShrink: 0 }}>
            {settingLoading ? (
              <span style={{ fontSize: "0.8rem", color: "#94A3B8" }}>Loading…</span>
            ) : (
              <>
                {settingMsg && (
                  <span style={{ fontSize: "0.78rem", fontWeight: 600, color: settingMsg.error ? "#DC2626" : "#059669" }}>
                    {settingMsg.text}
                  </span>
                )}
                <select
                  value={defaultYear ?? ""}
                  onChange={e => handleDefaultYearChange(e.target.value)}
                  disabled={settingSaving}
                  aria-label="Default year"
                  style={{
                    ...S.select,
                    width: isMobile ? "100%" : "auto",
                    fontSize: isMobile ? "16px" : "0.875rem",
                    opacity: settingSaving ? 0.6 : 1,
                    cursor: settingSaving ? "not-allowed" : "pointer",
                  }}
                >
                  {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </>
            )}
          </div>
        </div>
      </div>

      {/* user list card */}
      <div style={S.card}>
        <div style={S.cardHead}>
          <span style={S.cardTitle}>Active Users</span>
          <span style={S.pill}>{activeUsers.length}</span>
        </div>

        {activeUsers.length === 0 ? (
          <div style={S.empty}>No active users yet.</div>
        ) : (
          activeUsers.map(user => (
            <UserRow
              key={user.id}
              user={user}
              isEditing={editingId === user.id}
              editForm={editForm}
              onEditFormChange={setEditForm}
              onEdit={startEdit}
              onSave={saveEdit}
              onCancel={cancelEdit}
              onToggleActive={handleToggleActive}
              onRemove={handleRemove}
            />
          ))
        )}

        {inactiveUsers.length > 0 && (
          <>
            <div style={S.sectionLabel}>Disabled Users</div>
            {inactiveUsers.map(user => (
              <UserRow
                key={user.id}
                user={user}
                isEditing={false}
                editForm={editForm}
                onEditFormChange={setEditForm}
                onEdit={startEdit}
                onSave={saveEdit}
                onCancel={cancelEdit}
                onToggleActive={handleToggleActive}
                onRemove={handleRemove}
              />
            ))}
          </>
        )}
      </div>

      {/* add user form */}
      <div style={S.card}>
        <div style={S.cardHead}>
          <span style={S.cardTitle}>Add New User</span>
        </div>
        <form onSubmit={handleAddUser} style={{ ...S.form, ...(isMobile ? { display: "flex", flexDirection: "column", gap: "1rem", alignItems: "flex-start" } : {}) }}>
          {/* full name */}
          <div style={S.formGroup}>
            <label style={{ ...S.label, ...(isMobile ? { textAlign: "left" } : {}) }}>Full Name</label>
            <input
              style={{ ...S.input, ...(isMobile ? { fontSize: "16px", textAlign: "left" } : {}) }}
              placeholder="John Doe"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            />
          </div>

          {/* email */}
          <div style={S.formGroup}>
            <label style={{ ...S.label, ...(isMobile ? { textAlign: "left" } : {}) }}>Email</label>
            {isMobile ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                <input
                  style={{ ...S.input, fontSize: "16px", textAlign: "left" }}
                  placeholder="johndoe"
                  value={form.emailUsername}
                  onChange={e => setForm(f => ({ ...f, emailUsername: e.target.value }))}
                />
                <select
                  style={{ ...S.select, fontSize: "16px", textAlign: "left" }}
                  value={domain}
                  onChange={e => setDomain(e.target.value)}
                >
                  {EMAIL_DOMAINS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            ) : (
              <div style={{ display: "flex" }}>
                <input
                  style={S.inputLeft}
                  placeholder="jane.smith"
                  value={form.emailUsername}
                  onChange={e => setForm(f => ({ ...f, emailUsername: e.target.value }))}
                />
                <select
                  style={{ ...S.select, borderRadius: "0 0.5rem 0.5rem 0", width: "auto" }}
                  value={domain}
                  onChange={e => setDomain(e.target.value)}
                >
                  {EMAIL_DOMAINS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            )}
          </div>

          {/* role */}
          <div style={S.formGroup}>
            <label style={{ ...S.label, ...(isMobile ? { textAlign: "left" } : {}) }}>Role</label>
            <select
              style={{ ...S.select, ...(isMobile ? { fontSize: "16px", textAlign: "left" } : {}) }}
              value={form.role}
              onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
            >
              <option value="User">User</option>
              <option value="Admin">Admin</option>
            </select>
          </div>

          {/* submit */}
          <div style={{ display: "flex", alignItems: "flex-end", ...(isMobile ? { width: "100%" } : {}) }}>
            <button
              type="submit"
              style={{ ...S.addBtn, opacity: submitting ? 0.7 : 1, cursor: submitting ? "not-allowed" : "pointer", ...(isMobile ? { width: "100%" } : {}) }}
              disabled={submitting}
            >
              {submitting ? "Adding…" : "Add User"}
            </button>
          </div>

          {formError && <span style={S.formError}>{formError}</span>}
        </form>
      </div>

      {confirmModal && (
        <ConfirmModal
          title="Remove User"
          message={`Remove ${confirmModal.userName}? They will lose access to the PDC system immediately.`}
          confirmLabel="Remove"
          confirmColor="#DC2626"
          onConfirm={confirmUserRemove}
          onClose={() => setConfirmModal(null)}
        />
      )}
    </div>
  );
}

// ── UserRow subcomponent ──────────────────────────────────────────────────────
function UserRow({ user, isEditing, editForm, onEditFormChange, onEdit, onSave, onCancel, onToggleActive, onRemove }) {
  const isMobile = useIsMobile();
  const rowStyle = {
    ...S.row,
    ...(user.active ? {} : { opacity: 0.55 }),
    ...(isMobile ? { overflowX: "auto" } : {}),
  };

  return (
    <div style={rowStyle}>
      {/* avatar */}
      <div style={{ ...S.avatar, background: avatarColor(user.name) }}>
        {getInitials(user.name)}
      </div>

      {isEditing ? (
        /* ── edit mode ── */
        <>
          <input
            style={{ ...S.editInput, ...(isMobile ? { fontSize: "16px" } : {}) }}
            value={editForm.name}
            onChange={e => onEditFormChange(f => ({ ...f, name: e.target.value }))}
            autoFocus
            onKeyDown={e => { if (e.key === "Enter") onSave(user); if (e.key === "Escape") onCancel(); }}
          />
          <select
            style={{ ...S.editSelect, ...(isMobile ? { fontSize: "16px" } : {}) }}
            value={editForm.role}
            onChange={e => onEditFormChange(f => ({ ...f, role: e.target.value }))}
          >
            <option value="User">User</option>
            <option value="Admin">Admin</option>
          </select>
          <span style={S.editEmail}>{user.email}</span>
          <div style={S.actions}>
            <button style={btn("save")}   onClick={() => onSave(user)}>Save</button>
            <button style={btn("cancel")} onClick={onCancel}>Cancel</button>
          </div>
        </>
      ) : (
        /* ── display mode ── */
        <>
          <div style={S.userInfo}>
            <div style={{
              ...S.userName,
              ...(isMobile ? { whiteSpace: "normal", overflow: "visible", textOverflow: "clip" } : {}),
            }}>
              {user.name}
            </div>
            <div style={S.userEmail}>{user.email}</div>
          </div>
          <span style={badge(user.role)}>{user.role}</span>
          <div style={S.actions}>
            {user.active && (
              <button
                style={{ ...btn("edit"), ...(isMobile ? { padding: "0.35rem 0.5rem" } : {}) }}
                onClick={() => onEdit(user)}
              >
                {isMobile ? "✏️" : "Edit"}
              </button>
            )}
            <button
              style={{ ...btn(user.active ? "disable" : "enable"), ...(isMobile ? { padding: "0.35rem 0.5rem" } : {}) }}
              onClick={() => onToggleActive(user)}
            >
              {isMobile ? (user.active ? "🚫" : "✓") : (user.active ? "Disable" : "Enable")}
            </button>
            <button
              style={{ ...btn("remove"), ...(isMobile ? { padding: "0.35rem 0.5rem" } : {}) }}
              onClick={() => onRemove(user)}
            >
              {isMobile ? "🗑️" : "Remove"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
