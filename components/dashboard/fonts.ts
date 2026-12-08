import "./fonts.css";

/**
 * Stitch type system: Inter for UI, JetBrains Mono for order ids and SKUs.
 * Self-hosted from @fontsource rather than next/font/google, whose build-time
 * download breaks Turbopack builds on Netlify. Same shape as next/font
 * (`.variable` is a class that sets the CSS variable), so callers are unchanged.
 */
export const dashboardSans = { variable: "dashboard-font-sans" } as const;
export const dashboardMono = { variable: "dashboard-font-mono" } as const;
