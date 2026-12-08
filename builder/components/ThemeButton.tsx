import { safeHref } from "./safeHref";

/** Primary or outline button styled by the store theme. Renders nothing without a label. */
export function ThemeButton({ label, href, variant = "primary" }: { label?: string; href?: string; variant?: "primary" | "outline" | "light" | "outline-light" }) {
  if (!label) return null;
  const style =
    variant === "outline"
      ? { border: "2px solid var(--sf-primary)", color: "var(--sf-primary)" }
      : variant === "outline-light"
        ? { border: "2px solid currentColor", color: "inherit" }
      : variant === "light"
        ? { background: "#ffffff", color: "#111111" }
        : { background: "var(--sf-primary)", color: "var(--sf-primary-contrast)" };
  return (
    <a
      href={safeHref(href)}
      className="inline-flex items-center justify-center px-7 py-3 text-sm font-semibold transition-opacity hover:opacity-90"
      style={{ ...style, borderRadius: "var(--sf-radius)" }}
    >
      {label}
    </a>
  );
}
