export default function ConfirmModal({
  title,
  message,
  confirmLabel = "Delete",
  confirmColor = "#DC2626",
  onConfirm,
  onClose,
}) {
  return (
    <div
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: "fixed", inset: 0,
        background: "rgba(15, 23, 42, 0.5)",
        display: "flex", alignItems: "center", justifyContent: "center",
        zIndex: 2000, padding: "1rem",
      }}
    >
      <div style={{
        background: "#fff",
        borderRadius: 12,
        padding: 24,
        width: "100%",
        maxWidth: 380,
        fontFamily: "'Segoe UI', system-ui, sans-serif",
        boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
      }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: "#1E293B" }}>
          {title}
        </div>
        <div style={{ fontSize: 13, color: "#64748B", marginTop: 8 }}>
          {message}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 24 }}>
          <button
            onClick={onClose}
            style={{
              background: "#F1F5F9", color: "#475569", border: "none",
              padding: "8px 16px", borderRadius: 6, cursor: "pointer",
              fontSize: "0.875rem", fontFamily: "inherit",
            }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            style={{
              background: confirmColor, color: "#fff", border: "none",
              padding: "8px 16px", borderRadius: 6, cursor: "pointer",
              fontWeight: 600, fontSize: "0.875rem", fontFamily: "inherit",
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
