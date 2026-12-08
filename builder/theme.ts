/**
 * Theme engine: theme settings -> design tokens -> CSS custom properties.
 * Sections style themselves only with `var(--sf-*)`, so changing the theme
 * restyles every section at runtime (no Tailwind class generation needed).
 */

import type { CSSProperties } from "react";
import type { FontId, RadiusId, ThemePresetId, ThemeSettings, ThemeTokens } from "./types";

export const THEME_PRESETS: Record<ThemePresetId, { label: string; tokens: Omit<ThemeTokens, "fontFamily" | "radius" | "primaryContrast">; font: FontId; radius: RadiusId }> = {
  classic: {
    label: "Classic",
    tokens: { primary: "#2563eb", background: "#ffffff", surface: "#f8fafc", text: "#0f172a", muted: "#64748b", border: "#e2e8f0" },
    font: "inter",
    radius: "medium",
  },
  midnight: {
    label: "Midnight",
    tokens: { primary: "#a78bfa", background: "#0b1020", surface: "#141a2e", text: "#f1f5f9", muted: "#94a3b8", border: "#26304a" },
    font: "space-grotesk",
    radius: "large",
  },
  sunset: {
    label: "Sunset",
    tokens: { primary: "#ea580c", background: "#fffaf5", surface: "#fff1e6", text: "#1c1917", muted: "#78716c", border: "#fed7aa" },
    font: "poppins",
    radius: "large",
  },
  forest: {
    label: "Forest",
    tokens: { primary: "#15803d", background: "#fbfdf9", surface: "#f0f7ec", text: "#14211a", muted: "#5b6b60", border: "#d4e4cf" },
    font: "dm-sans",
    radius: "small",
  },
  minimal: {
    label: "Minimal",
    tokens: { primary: "#111111", background: "#ffffff", surface: "#f5f5f5", text: "#111111", muted: "#737373", border: "#e5e5e5" },
    font: "playfair",
    radius: "none",
  },
};

export const FONTS: Record<FontId, { label: string; stack: string; google: string }> = {
  inter: { label: "Inter", stack: "'Inter', system-ui, sans-serif", google: "Inter:wght@400;600;800" },
  poppins: { label: "Poppins", stack: "'Poppins', system-ui, sans-serif", google: "Poppins:wght@400;600;800" },
  playfair: { label: "Playfair Display", stack: "'Playfair Display', Georgia, serif", google: "Playfair+Display:wght@400;600;800" },
  "dm-sans": { label: "DM Sans", stack: "'DM Sans', system-ui, sans-serif", google: "DM+Sans:wght@400;600;800" },
  "space-grotesk": { label: "Space Grotesk", stack: "'Space Grotesk', system-ui, sans-serif", google: "Space+Grotesk:wght@400;600;700" },
};

export const RADII: Record<RadiusId, { label: string; value: string }> = {
  none: { label: "Square", value: "0px" },
  small: { label: "Small", value: "6px" },
  medium: { label: "Medium", value: "12px" },
  large: { label: "Large", value: "20px" },
};

export const DEFAULT_THEME: ThemeSettings = { preset: "classic" };

const HEX = /^#(?:[0-9a-f]{3}){1,2}$/i;

function expandHex(hex: string): string {
  return hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
}

/** Picks black or white text for a background, using WCAG relative luminance. */
export function contrastText(hex: string): string {
  const full = expandHex(hex).slice(1);
  const [r, g, b] = [0, 2, 4].map(i => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Contrast with white vs black; choose the higher.
  return (1.05) / (luminance + 0.05) >= (luminance + 0.05) / 0.05 ? "#ffffff" : "#111111";
}

export function resolveTheme(settings: ThemeSettings | undefined): ThemeTokens {
  const theme = settings ?? DEFAULT_THEME;
  const preset = THEME_PRESETS[theme.preset] ?? THEME_PRESETS.classic;
  const primary = theme.primaryColor && HEX.test(theme.primaryColor) ? expandHex(theme.primaryColor) : preset.tokens.primary;
  const font = FONTS[theme.font ?? preset.font] ?? FONTS.inter;
  const radius = RADII[theme.radius ?? preset.radius] ?? RADII.medium;
  return {
    ...preset.tokens,
    primary,
    primaryContrast: contrastText(primary),
    fontFamily: font.stack,
    radius: radius.value,
  };
}

export function themeStyle(tokens: ThemeTokens): CSSProperties {
  return {
    "--sf-primary": tokens.primary,
    "--sf-primary-contrast": tokens.primaryContrast,
    "--sf-bg": tokens.background,
    "--sf-surface": tokens.surface,
    "--sf-text": tokens.text,
    "--sf-muted": tokens.muted,
    "--sf-border": tokens.border,
    "--sf-font": tokens.fontFamily,
    "--sf-radius": tokens.radius,
    background: "var(--sf-bg)",
    color: "var(--sf-text)",
    fontFamily: "var(--sf-font)",
    minHeight: "100%",
  } as CSSProperties;
}

export function googleFontHref(settings: ThemeSettings | undefined): string {
  const theme = settings ?? DEFAULT_THEME;
  const preset = THEME_PRESETS[theme.preset] ?? THEME_PRESETS.classic;
  const font = FONTS[theme.font ?? preset.font] ?? FONTS.inter;
  return `https://fonts.googleapis.com/css2?family=${font.google}&display=swap`;
}
