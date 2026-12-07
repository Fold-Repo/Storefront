import { formatPrice } from "../catalogApi";
import { storefrontLinks } from "../links";
import type { CatalogProduct } from "../types";

export interface ProductGridProps {
  title: string;
  source: "all" | "category" | "selected";
  /** Category slug, used when source = "category". */
  category: string;
  /** Hand-picked products in display order, used when source = "selected". */
  picked?: { slug: string; name: string }[];
  layout?: "grid" | "carousel";
  sort: "newest" | "price_asc" | "price_desc" | "name_asc";
  limit: number;
  columns: 2 | 3 | 4;
  /** Filled by resolveData from the public catalog API — never edited by hand. */
  products?: CatalogProduct[];
  loadError?: string | null;
}

const COLUMN_CLASSES: Record<number, string> = {
  2: "grid-cols-2",
  3: "grid-cols-2 md:grid-cols-3",
  4: "grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
};

function priceLabel(product: CatalogProduct): string {
  const { min, max } = product.priceRange;
  if (min !== null && max !== null && max > min) {
    return `From ${formatPrice(min, product.currency)}`;
  }
  return formatPrice(product.price, product.currency);
}

export function ProductGrid({
  title,
  columns,
  limit,
  layout = "grid",
  source,
  products = [],
  loadError,
  isEditing,
}: ProductGridProps & { isEditing?: boolean }) {
  const shown = source === "selected" ? products : products.slice(0, limit);
  // Shoppers never see an empty or broken section; the merchant gets a hint in the editor.
  if (!products.length) {
    if (!isEditing) return null;
    return (
      <section className="px-6 py-14">
        <div
          className="mx-auto max-w-6xl border-2 border-dashed p-10 text-center text-sm"
          style={{ borderColor: "var(--sf-border)", color: "var(--sf-muted)", borderRadius: "var(--sf-radius)" }}
        >
          {loadError
            ? `Couldn't load products: ${loadError}`
            : "No products to show yet. Pick products, add active products in your dashboard, or change this section's filter."}
        </div>
      </section>
    );
  }

  return (
    <section className="px-6 py-14">
      <div className="mx-auto max-w-6xl">
        {title ? <h2 className="mb-8 text-2xl font-bold md:text-3xl">{title}</h2> : null}
        {layout === "carousel" ? (
          <div className="-mx-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-4" tabIndex={0} aria-label={title || "Products"}>
            {shown.map(product => (
              <div key={product.id} className="w-[46%] shrink-0 snap-start sm:w-[30%] lg:w-[22%]">
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        ) : (
          <div className={`grid gap-6 ${COLUMN_CLASSES[columns] ?? COLUMN_CLASSES[4]}`}>
            {shown.map(product => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function ProductCard({ product }: { product: CatalogProduct }) {
  return (
    <a href={storefrontLinks.product(product.slug)} className="group block">
      <div className="aspect-square w-full overflow-hidden" style={{ background: "var(--sf-surface)", borderRadius: "var(--sf-radius)" }}>
        {product.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : null}
      </div>
      <h3 className="mt-3 line-clamp-2 text-sm font-semibold">{product.name}</h3>
      <p className="mt-1 text-sm font-semibold" style={{ color: "var(--sf-primary)" }}>
        {priceLabel(product)}
      </p>
    </a>
  );
}
