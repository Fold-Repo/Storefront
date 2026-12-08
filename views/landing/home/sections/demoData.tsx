import type { CSSProperties } from "react";

/**
 * Self-contained data for the landing page's mock builder. Theme values mirror
 * the real builder's presets, but are kept here so the marketing page has no
 * dependency on the builder code.
 */

export type DemoThemeId = "classic" | "midnight" | "sunset" | "forest" | "minimal";

export interface DemoTheme {
  id: DemoThemeId;
  label: string;
  primary: string;
  primaryText: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  font: string;
  radius: string;
}

export const DEMO_THEMES: DemoTheme[] = [
  { id: "classic", label: "Classic", primary: "#2563eb", primaryText: "#ffffff", background: "#ffffff", surface: "#f1f5f9", text: "#0f172a", muted: "#64748b", border: "#e2e8f0", font: "ui-sans-serif, system-ui, sans-serif", radius: "12px" },
  { id: "midnight", label: "Midnight", primary: "#a78bfa", primaryText: "#0b1020", background: "#0b1020", surface: "#18203a", text: "#f1f5f9", muted: "#94a3b8", border: "#26304a", font: "ui-rounded, system-ui, sans-serif", radius: "20px" },
  { id: "sunset", label: "Sunset", primary: "#ea580c", primaryText: "#ffffff", background: "#fffaf5", surface: "#ffedd5", text: "#1c1917", muted: "#78716c", border: "#fed7aa", font: "ui-rounded, system-ui, sans-serif", radius: "20px" },
  { id: "forest", label: "Forest", primary: "#15803d", primaryText: "#ffffff", background: "#fbfdf9", surface: "#e7f2e1", text: "#14211a", muted: "#5b6b60", border: "#d4e4cf", font: "ui-sans-serif, system-ui, sans-serif", radius: "6px" },
  { id: "minimal", label: "Minimal", primary: "#111111", primaryText: "#ffffff", background: "#ffffff", surface: "#f5f5f5", text: "#111111", muted: "#737373", border: "#e5e5e5", font: "Georgia, 'Times New Roman', serif", radius: "0px" },
];

export const themeById = (id: DemoThemeId) => DEMO_THEMES.find((t) => t.id === id) ?? DEMO_THEMES[0];

export const themeVars = (t: DemoTheme): CSSProperties =>
  ({
    "--d-primary": t.primary,
    "--d-primary-text": t.primaryText,
    "--d-bg": t.background,
    "--d-surface": t.surface,
    "--d-text": t.text,
    "--d-muted": t.muted,
    "--d-border": t.border,
    "--d-radius": t.radius,
    fontFamily: t.font,
  }) as CSSProperties;

export type DemoBlockType = "hero" | "products" | "text" | "banner";

export interface DemoBlock {
  id: string;
  type: DemoBlockType;
}

export const BLOCK_LABELS: Record<DemoBlockType, string> = {
  hero: "Hero banner",
  products: "Product grid",
  text: "Text block",
  banner: "Promo strip",
};

export const BLOCK_HINTS: Record<DemoBlockType, string> = {
  hero: "Headline, image and call to action",
  products: "Live items from your POS",
  text: "Tell your story",
  banner: "Free delivery, offers, news",
};

export const DEMO_PRODUCTS = [
  { name: "Ankara tote", price: "£24", hue: "from-amber-300 to-rose-400" },
  { name: "Shea body butter", price: "£12", hue: "from-lime-200 to-emerald-400" },
  { name: "Clay mug", price: "£18", hue: "from-sky-200 to-indigo-400" },
  { name: "Woven basket", price: "£32", hue: "from-orange-200 to-amber-500" },
];

/** Renders one mini storefront block using the --d-* variables set on an ancestor. */
export const MiniBlock = ({ type, compact = false }: { type: DemoBlockType; compact?: boolean }) => {
  switch (type) {
    case "hero":
      return (
        <div
          className="relative overflow-hidden px-4 py-6 sm:px-6 sm:py-8"
          style={{ background: "var(--d-surface)", borderRadius: "var(--d-radius)" }}
        >
          <div className="relative z-10 max-w-[65%]">
            <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "var(--d-primary)" }}>
              New season
            </p>
            <p className={`mt-1 font-bold leading-tight ${compact ? "text-base" : "text-lg sm:text-2xl"}`} style={{ color: "var(--d-text)" }}>
              Handmade goods, delivered fast
            </p>
            <span
              className="mt-3 inline-block px-3 py-1.5 text-[11px] font-semibold"
              style={{ background: "var(--d-primary)", color: "var(--d-primary-text)", borderRadius: "var(--d-radius)" }}
            >
              Shop now
            </span>
          </div>
          <div
            aria-hidden
            className="absolute -right-6 top-1/2 h-28 w-28 -translate-y-1/2 opacity-90 sm:h-36 sm:w-36"
            style={{ background: "var(--d-primary)", borderRadius: "999px", filter: "blur(0px)", opacity: 0.18 }}
          />
          <div
            aria-hidden
            className="absolute right-4 top-1/2 h-16 w-16 -translate-y-1/2 bg-gradient-to-br from-amber-300 to-rose-400 shadow-lg sm:h-20 sm:w-20"
            style={{ borderRadius: "var(--d-radius)" }}
          />
        </div>
      );
    case "products":
      return (
        <div className="px-1">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-bold sm:text-sm" style={{ color: "var(--d-text)" }}>Best sellers</p>
            <p className="text-[10px]" style={{ color: "var(--d-muted)" }}>Synced from POS</p>
          </div>
          <div className={`grid gap-2 ${compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}>
            {DEMO_PRODUCTS.map((p) => (
              <div
                key={p.name}
                className="overflow-hidden border"
                style={{ borderColor: "var(--d-border)", background: "var(--d-bg)", borderRadius: "var(--d-radius)" }}
              >
                <div className={`aspect-[4/3] bg-gradient-to-br ${p.hue}`} />
                <div className="p-1.5">
                  <p className="truncate text-[10px] font-medium" style={{ color: "var(--d-text)" }}>{p.name}</p>
                  <p className="text-[10px] font-bold" style={{ color: "var(--d-primary)" }}>{p.price}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    case "text":
      return (
        <div className="px-1 py-1">
          <p className="text-xs font-bold sm:text-sm" style={{ color: "var(--d-text)" }}>Our story</p>
          <p className="mt-1 text-[11px] leading-relaxed" style={{ color: "var(--d-muted)" }}>
            We started on a market stall in 2019. Every piece is still made by hand, and every order ships within 48 hours.
          </p>
        </div>
      );
    case "banner":
      return (
        <div
          className="px-3 py-2 text-center text-[11px] font-semibold"
          style={{ background: "var(--d-primary)", color: "var(--d-primary-text)", borderRadius: "var(--d-radius)" }}
        >
          Free delivery on orders over £40 · Pay with card, OPay or WhatsApp
        </div>
      );
  }
};

/** Store header used at the top of mini previews. */
export const MiniStoreHeader = ({ name = "Ade & Co." }: { name?: string }) => (
  <div className="flex items-center justify-between px-1 pb-2">
    <p className="text-sm font-extrabold tracking-tight" style={{ color: "var(--d-text)" }}>{name}</p>
    <div className="flex items-center gap-3 text-[10px]" style={{ color: "var(--d-muted)" }}>
      <span className="hidden sm:inline">Shop</span>
      <span className="hidden sm:inline">About</span>
      <span
        className="px-2 py-0.5 font-semibold"
        style={{ background: "var(--d-surface)", color: "var(--d-text)", borderRadius: "var(--d-radius)" }}
      >
        Cart · 2
      </span>
    </div>
  </div>
);
