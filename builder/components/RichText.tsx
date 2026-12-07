export interface RichTextProps {
  heading: string;
  body: string;
  align: "left" | "center";
  width: "narrow" | "wide";
}

/** Plain-text paragraphs (blank line = new paragraph). Rich formatting comes in Phase 1. */
export function RichText({ heading, body, align, width }: RichTextProps) {
  const paragraphs = String(body || "")
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean);

  return (
    <section className="px-6 py-14">
      <div
        className={`mx-auto ${width === "wide" ? "max-w-5xl" : "max-w-2xl"}`}
        style={{ textAlign: align }}
      >
        {heading ? <h2 className="mb-5 text-3xl font-bold">{heading}</h2> : null}
        {paragraphs.map((p, i) => (
          <p key={i} className="mb-4 whitespace-pre-line text-base leading-relaxed" style={{ color: "var(--sf-muted)" }}>
            {p}
          </p>
        ))}
      </div>
    </section>
  );
}
