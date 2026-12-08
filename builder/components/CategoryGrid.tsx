import { storefrontLinks } from "../links";
import type { CatalogCategory } from "../types";

export interface CategoryGridProps {
  title: string;
  style: "tiles" | "circles";
  limit: number;
  /** Filled by resolveData from the public catalog API. */
  categories?: CatalogCategory[];
  loadError?: string | null;
}

export function CategoryGrid({ title, style, limit, categories = [], loadError, isEditing }: CategoryGridProps & { isEditing?: boolean }) {
  const items = categories.slice(0, Math.max(1, limit || 6));
  if (!items.length) {
    if (!isEditing) return null;
    return (
      <section className="px-6 py-14">
        <div
          className="mx-auto max-w-6xl border-2 border-dashed p-10 text-center text-sm"
          style={{ borderColor: "var(--sf-border)", color: "var(--sf-muted)", borderRadius: "var(--sf-radius)" }}
        >
          {loadError ? `Couldn't load categories: ${loadError}` : "No categories yet. Add categories to your products in the dashboard."}
        </div>
      </section>
    );
  }

  return (
    <section className="px-6 py-14">
      <div className="mx-auto max-w-6xl">
        {title ? <h2 className="mb-8 text-2xl font-bold md:text-3xl">{title}</h2> : null}
        {style === "circles" ? (
          <div className="flex flex-wrap justify-center gap-6 md:gap-10">
            {items.map(c => (
              <a key={c.id} href={storefrontLinks.category(c.slug)} className="group flex w-24 flex-col items-center gap-3 text-center md:w-28">
                <span className="block aspect-square w-full overflow-hidden rounded-full" style={{ background: "var(--sf-surface)" }}>
                  {c.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.image} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  ) : null}
                </span>
                <span className="text-sm font-semibold">{c.name}</span>
              </a>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {items.map(c => (
              <a
                key={c.id}
                href={storefrontLinks.category(c.slug)}
                className="group relative flex aspect-[4/3] items-end overflow-hidden p-4"
                style={{ background: "var(--sf-surface)", borderRadius: "var(--sf-radius)" }}
              >
                {c.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                ) : null}
                {c.image ? <span className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" /> : null}
                <span className={`relative text-base font-semibold ${c.image ? "text-white" : ""}`}>{c.name}</span>
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
