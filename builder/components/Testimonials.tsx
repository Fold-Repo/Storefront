export interface TestimonialsProps {
  title: string;
  items: { quote: string; name: string; detail: string }[];
  style: "cards" | "quote";
}

export function Testimonials({ title, items = [], style }: TestimonialsProps) {
  const list = items.filter(i => i.quote);
  if (!list.length) return null;

  if (style === "quote") {
    const first = list[0];
    return (
      <section className="px-6 py-20" style={{ background: "var(--sf-surface)" }}>
        <figure className="mx-auto max-w-3xl text-center">
          <blockquote className="text-2xl font-medium leading-snug md:text-3xl">&ldquo;{first.quote}&rdquo;</blockquote>
          <figcaption className="mt-6 text-sm" style={{ color: "var(--sf-muted)" }}>
            <span className="font-semibold" style={{ color: "var(--sf-text)" }}>{first.name}</span>
            {first.detail ? ` · ${first.detail}` : null}
          </figcaption>
        </figure>
      </section>
    );
  }

  return (
    <section className="px-6 py-14">
      <div className="mx-auto max-w-6xl">
        {title ? <h2 className="mb-8 text-center text-2xl font-bold md:text-3xl">{title}</h2> : null}
        <div className="grid gap-6 md:grid-cols-3">
          {list.map((t, i) => (
            <figure key={i} className="flex flex-col border p-6" style={{ borderColor: "var(--sf-border)", borderRadius: "var(--sf-radius)" }}>
              <blockquote className="flex-1 leading-relaxed">&ldquo;{t.quote}&rdquo;</blockquote>
              <figcaption className="mt-5 text-sm">
                <span className="font-semibold">{t.name}</span>
                {t.detail ? <span style={{ color: "var(--sf-muted)" }}> · {t.detail}</span> : null}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
