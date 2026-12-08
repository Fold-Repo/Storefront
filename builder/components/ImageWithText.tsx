import { ThemeButton } from "./ThemeButton";

export interface ImageWithTextProps {
  imageUrl?: string;
  imageAlt: string;
  imagePosition: "left" | "right";
  eyebrow: string;
  heading: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  background: "none" | "surface";
}

export function ImageWithText({ imageUrl, imageAlt, imagePosition, eyebrow, heading, body, ctaLabel, ctaHref, background }: ImageWithTextProps) {
  const paragraphs = String(body || "").split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  return (
    <section className="px-6 py-16" style={{ background: background === "surface" ? "var(--sf-surface)" : undefined }}>
      <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-2">
        <div
          className={`aspect-[4/3] w-full overflow-hidden ${imagePosition === "right" ? "md:order-2" : ""}`}
          style={{ background: background === "surface" ? "var(--sf-bg)" : "var(--sf-surface)", borderRadius: "var(--sf-radius)" }}
        >
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt={imageAlt} loading="lazy" className="h-full w-full object-cover" />
          ) : null}
        </div>
        <div>
          {eyebrow ? (
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest" style={{ color: "var(--sf-primary)" }}>
              {eyebrow}
            </p>
          ) : null}
          {heading ? <h2 className="text-3xl font-bold leading-tight md:text-4xl">{heading}</h2> : null}
          {paragraphs.map((p, i) => (
            <p key={i} className="mt-4 whitespace-pre-line leading-relaxed" style={{ color: "var(--sf-muted)" }}>
              {p}
            </p>
          ))}
          {ctaLabel ? (
            <div className="mt-8">
              <ThemeButton label={ctaLabel} href={ctaHref} />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
