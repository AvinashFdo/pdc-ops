import { useState } from "react";
import axios from "axios";
import { API_URL } from "../auth/authConfig";
import { useIsMobile } from "../hooks/useIsMobile";

const ALL_STATUSES = ["Not Started", "In Progress", "Completed"];

const STATUS_CONFIG = {
  "Not Started": { bg: "#F1F5F9", color: "#64748B", border: "#E2E8F0" },
  "In Progress": { bg: "#EFF6FF", color: "#2563EB", border: "#BFDBFE" },
  "Completed":   { bg: "#F0FDF4", color: "#166534", border: "#BBF7D0" },
};

const AVATAR_PALETTE = ["#0C4A6E", "#2E6FA3", "#C2622D", "#3A7D5B", "#7C3AED", "#BE185D"];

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

function formatDate(dateStr) {
  if (!dateStr) return "";
  const d = String(dateStr).includes("T")
    ? new Date(dateStr)
    : new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function Divider() {
  return <hr style={{ border: "none", borderTop: "1px solid #F1F5F9", margin: "0 0 1rem" }} />;
}

export default function TaskDetailModal({ task, currentUser, onClose, onStatusChange, phaseConfig }) {
  const [status, setStatus] = useState(task.status);
  const [updating, setUpdating] = useState(false);
  const isMobile = useIsMobile();

  const canUpdateStatus = task.assignees?.some(a => a.id === currentUser?.id);

  const todayStr = new Date().toISOString().slice(0, 10);
  const isOverdue = task.dueDate
    && task.dueDate.slice(0, 10) < todayStr
    && status !== "Completed";

  async function handleStatusChange(newStatus) {
    if (newStatus === status || updating) return;
    setUpdating(true);
    try {
      await axios.put(`${API_URL}/tasks/${task.id}`, { status: newStatus });
      setStatus(newStatus);
      onStatusChange(task.id, newStatus);
    } catch {
      // silent - dropdown stays at last committed value
    } finally {
      setUpdating(false);
    }
  }

  function handleBackdropClick(e) {
    if (e.target === e.currentTarget) onClose();
  }

  const statusCfg = STATUS_CONFIG[status] || STATUS_CONFIG["Not Started"];

  return (
    <div
      onClick={handleBackdropClick}
      style={{
        position: "fixed", inset: 0,
        background: "rgba(15, 23, 42, 0.5)",
        display: "flex", alignItems: isMobile ? "flex-start" : "center", justifyContent: "center",
        zIndex: 1000, padding: isMobile ? 0 : "1rem",
      }}
    >
      <div style={{
        background: "#fff",
        borderRadius: isMobile ? 0 : "0.875rem",
        boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
        width: "100%",
        maxWidth: isMobile ? "100%" : "480px",
        maxHeight: isMobile ? "100%" : "90vh",
        height: isMobile ? "100%" : "auto",
        display: "flex",
        flexDirection: "column",
        fontFamily: "'Segoe UI', system-ui, sans-serif",
        overflow: "hidden",
      }}>

        {/* Header */}
        <div style={{
          background: phaseConfig.color,
          padding: "1rem 1.25rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#fff" }}>
              {task.phase} - {phaseConfig.label}
            </span>
            <span style={{
              fontSize: "0.72rem", color: "rgba(255,255,255,0.7)",
              background: "rgba(255,255,255,0.15)", borderRadius: "9999px",
              padding: "0.1rem 0.5rem",
            }}>
              Week {task.weekNumber}, {task.year ?? 2026}
            </span>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "rgba(255,255,255,0.15)", border: "none",
              cursor: "pointer", color: "#fff", fontSize: "1rem",
              lineHeight: 1, padding: "0.25rem 0.5rem",
              borderRadius: "0.375rem", fontFamily: "inherit",
            }}
          >✕</button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: "auto", padding: "1.25rem" }}>

          {/* Title + status badge */}
          <div style={{
            display: "flex", alignItems: "flex-start",
            justifyContent: "space-between", gap: "12px", marginBottom: "0.75rem",
          }}>
            <h2 style={{
              fontSize: "1.1rem", fontWeight: 700, color: "#1E293B",
              margin: 0, lineHeight: 1.4,
            }}>
              {task.title}
            </h2>
            <span style={{
              display: "inline-flex", alignItems: "center",
              padding: "0.15rem 0.6rem", borderRadius: "9999px",
              fontSize: "0.72rem", fontWeight: 600, whiteSpace: "nowrap", flexShrink: 0,
              background: statusCfg.bg, color: statusCfg.color,
              border: `1px solid ${statusCfg.border}`,
            }}>
              {status}
            </span>
          </div>

          {/* Description */}
          <p style={{
            fontSize: "13px", lineHeight: 1.6, margin: "0 0 1rem",
            color: task.description ? "#64748B" : "#94A3B8",
            fontStyle: task.description ? "normal" : "italic",
          }}>
            {task.description || "No description provided."}
          </p>

          <Divider />

          {/* Due date */}
          {task.dueDate && (
            <div style={{ marginBottom: "1rem", fontSize: "0.8rem" }}>
              <span style={{ color: "#64748B", fontWeight: 500 }}>Due: </span>
              <span style={{ fontWeight: 600, color: isOverdue ? "#DC2626" : "#1E293B" }}>
                {formatDate(task.dueDate)}
                {isOverdue && " · Overdue"}
              </span>
            </div>
          )}

          {/* Assignees */}
          {task.assignees && task.assignees.length > 0 && (
            <div style={{ marginBottom: "1rem" }}>
              <div style={{
                fontSize: "0.7rem", fontWeight: 600, color: "#94A3B8",
                textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.5rem",
              }}>
                Assignees
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {task.assignees.map((a, i) => (
                  <div key={a.id || i} style={{
                    display: "inline-flex", alignItems: "center", gap: "6px",
                    background: "#F1F5F9", borderRadius: "20px",
                    padding: "3px 10px 3px 3px", fontSize: "13px",
                  }}>
                    <div style={{
                      width: "1.3rem", height: "1.3rem", borderRadius: "50%",
                      background: avatarColor(a.name),
                      display: "flex", alignItems: "center", justifyContent: "center",
                      color: "#fff", fontWeight: 700, fontSize: "0.52rem",
                      flexShrink: 0, userSelect: "none",
                    }}>
                      {getInitials(a.name)}
                    </div>
                    <span style={{ color: "#475569", fontWeight: 500 }}>{a.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CC */}
          {task.cc && task.cc.length > 0 && (
            <>
              <Divider />
              <div style={{ marginBottom: "1rem" }}>
                <div style={{
                  fontSize: "0.7rem", fontWeight: 600, color: "#94A3B8",
                  textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.5rem",
                }}>
                  CC
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {task.cc.map((c, i) => (
                    <div key={c.id || i} style={{
                      display: "inline-flex", alignItems: "center", gap: "6px",
                      background: "#F1F5F9", borderRadius: "20px",
                      padding: "3px 10px 3px 3px", fontSize: "13px",
                    }}>
                      <div style={{
                        width: "1.3rem", height: "1.3rem", borderRadius: "50%",
                        background: avatarColor(c.name),
                        display: "flex", alignItems: "center", justifyContent: "center",
                        color: "#fff", fontWeight: 700, fontSize: "0.52rem",
                        flexShrink: 0, userSelect: "none",
                      }}>
                        {getInitials(c.name)}
                      </div>
                      <span style={{ color: "#64748B", fontWeight: 500 }}>{c.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          <Divider />

          {/* Created by */}
          <div style={{ fontSize: "0.75rem", color: "#94A3B8" }}>
            Created by{" "}
            <span style={{ color: "#64748B", fontWeight: 500 }}>
              {task.createdBy?.name || "Unknown"}
            </span>
            {" · "}{formatDate(task.createdAt)}
          </div>

          {/* Status dropdown - only if current user is an assignee */}
          {canUpdateStatus && (
            <div style={{ marginTop: "1.25rem" }}>
              <div style={{
                fontSize: "0.7rem", fontWeight: 600, color: "#94A3B8",
                textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.4rem",
              }}>
                Update Status
              </div>
              <select
                value={status}
                disabled={updating}
                onChange={e => handleStatusChange(e.target.value)}
                style={{
                  width: "100%", padding: "0.45rem 0.625rem",
                  border: "1px solid #CBD5E1", borderRadius: "0.5rem",
                  fontSize: isMobile ? "16px" : "0.875rem", color: "#1E293B",
                  background: "#fff",
                  cursor: updating ? "not-allowed" : "pointer",
                  fontFamily: "inherit", outline: "none",
                  opacity: updating ? 0.6 : 1,
                }}
              >
                {ALL_STATUSES.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
