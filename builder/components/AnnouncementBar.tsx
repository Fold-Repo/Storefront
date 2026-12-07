import { safeHref } from "./safeHref";

export interface AnnouncementBarProps {
  text: string;
  linkLabel: string;
  linkHref: string;
  tone: "primary" | "dark" | "surface";
}

const TONES: Record<AnnouncementBarProps["tone"], { background: string; color: string }> = {
  primary: { background: "var(--sf-primary)", color: "var(--sf-primary-contrast)" },
  dark: { background: "#111111", color: "#ffffff" },
  surface: { background: "var(--sf-surface)", color: "var(--sf-text)" },
};

export function AnnouncementBar({ text, linkLabel, linkHref, tone }: AnnouncementBarProps) {
  if (!text) return null;
  return (
    <div className="px-4 py-2.5 text-center text-sm font-medium" style={TONES[tone] ?? TONES.primary}>
      {text}
      {linkLabel ? (
        <a href={safeHref(linkHref)} className="ml-2 underline underline-offset-2">
          {linkLabel}
        </a>
      ) : null}
    </div>
  );
}
