import { ThemeButton } from "./ThemeButton";

export interface CallToActionProps {
  heading: string;
  text: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  style: "banner" | "boxed" | "image";
  imageUrl?: string;
}

export function CallToAction({ heading, text, primaryLabel, primaryHref, secondaryLabel, secondaryHref, style, imageUrl }: CallToActionProps) {
  const content = (onDark: boolean) => (
    <>
      {heading ? <h2 className="text-3xl font-bold leading-tight md:text-4xl">{heading}</h2> : null}
      {text ? <p className="mx-auto mt-4 max-w-2xl text-lg" style={{ opacity: 0.85 }}>{text}</p> : null}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ThemeButton label={primaryLabel} href={primaryHref} variant={onDark ? "light" : "primary"} />
        <ThemeButton label={secondaryLabel} href={secondaryHref} variant={onDark ? "outline-light" : "outline"} />
      </div>
    </>
  );

  if (style === "image") {
    return (
      <section className="relative overflow-hidden px-6 py-24 text-center text-white" style={{ background: "#111" }}>
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : null}
        <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.5)" }} />
        <div className="relative mx-auto max-w-3xl">{content(true)}</div>
      </section>
    );
  }

  if (style === "boxed") {
    return (
      <section className="px-6 py-14">
        <div
          className="mx-auto max-w-5xl px-6 py-14 text-center"
          style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)", borderRadius: "var(--sf-radius)" }}
        >
          {content(true)}
        </div>
      </section>
    );
  }

  return (
    <section className="px-6 py-16 text-center" style={{ background: "var(--sf-surface)" }}>
      <div className="mx-auto max-w-3xl">{content(false)}</div>
    </section>
  );
}
