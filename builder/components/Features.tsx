export type FeatureIcon = "truck" | "shield" | "return" | "chat" | "star" | "leaf" | "gift" | "clock";

export interface FeaturesProps {
  title: string;
  items: { icon: FeatureIcon; title: string; text: string }[];
  style: "plain" | "cards";
}

// Simple 24px outline icons, drawn inline so sections need no icon library at render time.
const ICON_PATHS: Record<FeatureIcon, string> = {
  truck: "M3 7h11v8H3zM14 10h4l3 3v2h-7M7.5 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  shield: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM9 12l2 2 4-4",
  return: "M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3",
  chat: "M4 5h16v11H8l-4 4z",
  star: "M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z",
  leaf: "M5 19c0-8 6-14 15-14 0 9-6 15-14 15M5 19l7-7",
  gift: "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-3-6-3-6 0M12 7c2-3 6-3 6 0",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
};

export const FEATURE_ICON_OPTIONS: { label: string; value: FeatureIcon }[] = [
  { label: "Delivery", value: "truck" },
  { label: "Secure", value: "shield" },
  { label: "Returns", value: "return" },
  { label: "Support", value: "chat" },
  { label: "Quality", value: "star" },
  { label: "Natural", value: "leaf" },
  { label: "Gift", value: "gift" },
  { label: "Fast", value: "clock" },
];

export function Features({ title, items = [], style }: FeaturesProps) {
  if (!items.length) return null;
  return (
    <section className="px-6 py-14">
      <div className="mx-auto max-w-6xl">
        {title ? <h2 className="mb-8 text-center text-2xl font-bold md:text-3xl">{title}</h2> : null}
        <div className={`grid gap-6 ${items.length >= 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
          {items.map((item, i) => (
            <div
              key={i}
              className={`flex flex-col items-center text-center ${style === "cards" ? "border p-6" : "p-2"}`}
              style={style === "cards" ? { borderColor: "var(--sf-border)", borderRadius: "var(--sf-radius)", background: "var(--sf-bg)" } : undefined}
            >
              <span className="grid h-12 w-12 place-items-center rounded-full" style={{ background: "var(--sf-surface)", color: "var(--sf-primary)" }}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={ICON_PATHS[item.icon] ?? ICON_PATHS.star} />
                </svg>
              </span>
              {item.title ? <h3 className="mt-4 font-semibold">{item.title}</h3> : null}
              {item.text ? <p className="mt-1 text-sm" style={{ color: "var(--sf-muted)" }}>{item.text}</p> : null}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
