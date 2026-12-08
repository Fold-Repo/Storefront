"use client";

import { THEME_PRESETS } from "../theme";
import type { ThemePresetId } from "../types";
import { fieldLabel } from "./fieldStyles";

/** Theme preset chooser with colour swatches instead of a plain dropdown. */
export function ThemePresetInput({
  value,
  onChange,
  readOnly,
}: {
  value: ThemePresetId | undefined;
  onChange: (value: ThemePresetId) => void;
  readOnly?: boolean;
}) {
  const current = value ?? "classic";
  return (
    <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
      <legend style={fieldLabel}>Preset</legend>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        {(Object.keys(THEME_PRESETS) as ThemePresetId[]).map(id => {
          const preset = THEME_PRESETS[id];
          const active = id === current;
          return (
            <label
              key={id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: 6,
                border: `2px solid ${active ? "#2563eb" : "#e4e4e7"}`,
                borderRadius: 8,
                cursor: readOnly ? "default" : "pointer",
                background: "#fff",
                fontSize: 13,
                color: "#111",
              }}
            >
              <input
                type="radio"
                name="theme-preset"
                value={id}
                checked={active}
                disabled={readOnly}
                onChange={() => onChange(id)}
                style={{ position: "absolute", opacity: 0, width: 1, height: 1 }}
              />
              <span
                aria-hidden
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 6,
                  border: `1px solid ${preset.tokens.border}`,
                  background: `linear-gradient(135deg, ${preset.tokens.background} 50%, ${preset.tokens.surface} 50%)`,
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <span style={{ width: 10, height: 10, borderRadius: 999, background: preset.tokens.primary }} />
              </span>
              {preset.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
