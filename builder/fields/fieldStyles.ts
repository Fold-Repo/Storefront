/**
 * Shared inline styles for custom Puck fields. Inline (not Tailwind) so the
 * fields match Puck's own sidebar inputs regardless of the app's CSS.
 */

import type { CSSProperties } from "react";

export const fieldLabel: CSSProperties = { fontSize: 14, fontWeight: 600, marginBottom: 8, color: "#111" };

export const input: CSSProperties = {
  width: "100%",
  padding: "8px 10px",
  border: "1px solid #d4d4d8",
  borderRadius: 6,
  fontSize: 13,
  background: "#fff",
  color: "#111",
  boxSizing: "border-box",
};

export const button: CSSProperties = {
  padding: "6px 10px",
  border: "1px solid #d4d4d8",
  borderRadius: 6,
  fontSize: 13,
  background: "#fff",
  color: "#111",
  cursor: "pointer",
};

export const primaryButton: CSSProperties = { ...button, background: "#2563eb", borderColor: "#2563eb", color: "#fff", fontWeight: 600 };

export const hint: CSSProperties = { fontSize: 12, color: "#71717a", marginTop: 6 };

export const errorText: CSSProperties = { fontSize: 12, color: "#b91c1c", marginTop: 6 };

export const listRow: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  padding: "6px 8px",
  border: "1px solid #e4e4e7",
  borderRadius: 6,
  background: "#fff",
  fontSize: 13,
};

export const iconButton: CSSProperties = {
  border: "none",
  background: "transparent",
  cursor: "pointer",
  padding: "2px 6px",
  fontSize: 13,
  color: "#52525b",
  borderRadius: 4,
};
