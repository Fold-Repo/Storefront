import { safeHref } from "./safeHref";

export type HeroVariant = "centered" | "split" | "image-background";

export interface HeroProps {
  variant: HeroVariant;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string;
}

function CallToAction({ label, href }: { label: string; href: string }) {
  if (!label) return null;
  return (
    <a
      href={safeHref(href)}
      className="inline-flex items-center justify-center px-7 py-3 text-sm font-semibold transition-opacity hover:opacity-90"
      style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)", borderRadius: "var(--sf-radius)" }}
    >
      {label}
    </a>
  );
}

export function Hero({ variant, eyebrow, title, subtitle, ctaLabel, ctaHref, imageUrl }: HeroProps) {
  if (variant === "image-background") {
    return (
      <section
        className="relative flex min-h-[480px] items-center justify-center overflow-hidden px-6 py-24 text-center"
        style={{ background: "var(--sf-surface)" }}
      >
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : null}
        <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.45)" }} />
        <div className="relative max-w-3xl text-white">
          {eyebrow ? <p className="mb-3 text-sm font-semibold uppercase tracking-widest opacity-90">{eyebrow}</p> : null}
          <h1 className="text-4xl font-extrabold leading-tight md:text-6xl">{title}</h1>
          {subtitle ? <p className="mx-auto mt-5 max-w-2xl text-lg opacity-90">{subtitle}</p> : null}
          <div className="mt-8">
            <CallToAction label={ctaLabel} href={ctaHref} />
          </div>
        </div>
      </section>
    );
  }

  if (variant === "split") {
    return (
      <section className="px-6 py-16 md:py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-2">
          <div>
            {eyebrow ? (
              <p className="mb-3 text-sm font-semibold uppercase tracking-widest" style={{ color: "var(--sf-primary)" }}>
                {eyebrow}
              </p>
            ) : null}
            <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">{title}</h1>
            {subtitle ? <p className="mt-5 text-lg" style={{ color: "var(--sf-muted)" }}>{subtitle}</p> : null}
            <div className="mt-8">
              <CallToAction label={ctaLabel} href={ctaHref} />
            </div>
          </div>
          <div
            className="aspect-[4/3] w-full overflow-hidden"
            style={{ background: "var(--sf-surface)", borderRadius: "var(--sf-radius)" }}
          >
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="" className="h-full w-full object-cover" />
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="px-6 py-20 text-center md:py-28" style={{ background: "var(--sf-surface)" }}>
      <div className="mx-auto max-w-3xl">
        {eyebrow ? (
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest" style={{ color: "var(--sf-primary)" }}>
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-4xl font-extrabold leading-tight md:text-6xl">{title}</h1>
        {subtitle ? <p className="mx-auto mt-5 max-w-2xl text-lg" style={{ color: "var(--sf-muted)" }}>{subtitle}</p> : null}
        <div className="mt-8">
          <CallToAction label={ctaLabel} href={ctaHref} />
        </div>
      </div>
    </section>
  );
}
