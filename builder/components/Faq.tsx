export interface FaqProps {
  title: string;
  items: { question: string; answer: string }[];
}

/** Native <details> accordion: works without JavaScript and is keyboard accessible. */
export function Faq({ title, items = [] }: FaqProps) {
  const list = items.filter(i => i.question);
  if (!list.length) return null;
  return (
    <section className="px-6 py-14">
      <div className="mx-auto max-w-3xl">
        {title ? <h2 className="mb-8 text-center text-2xl font-bold md:text-3xl">{title}</h2> : null}
        <div className="divide-y border-y" style={{ borderColor: "var(--sf-border)" }}>
          {list.map((item, i) => (
            <details key={i} className="group py-4" style={{ borderColor: "var(--sf-border)" }}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {item.question}
                <span aria-hidden className="text-xl transition-transform group-open:rotate-45" style={{ color: "var(--sf-primary)" }}>
                  +
                </span>
              </summary>
              <p className="mt-3 whitespace-pre-line leading-relaxed" style={{ color: "var(--sf-muted)" }}>
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
