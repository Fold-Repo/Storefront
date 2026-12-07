import { storefrontLinks } from "../../links";
import type { CatalogProductDetail } from "../../types";
import { AddToCart } from "../AddToCart";

/** Built-in product page: gallery, price, options, add to cart, description. */
export function ProductDetail({ product }: { product: CatalogProductDetail }) {
  const [main, ...rest] = product.images;
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm" style={{ color: "var(--sf-muted)" }}>
        <a href="/products" className="hover:underline">
          Shop
        </a>
        {product.category ? (
          <>
            {" / "}
            <a href={storefrontLinks.category(product.category.slug)} className="hover:underline">
              {product.category.name}
            </a>
          </>
        ) : null}
      </nav>
      <div className="grid gap-10 md:grid-cols-2">
        <div className="space-y-3">
          <div className="aspect-square overflow-hidden" style={{ background: "var(--sf-surface)", borderRadius: "var(--sf-radius)" }}>
            {main ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={main.url} alt={main.alt || product.name} className="h-full w-full object-cover" />
            ) : null}
          </div>
          {rest.length ? (
            <div className="grid grid-cols-4 gap-3">
              {rest.slice(0, 8).map((image, i) => (
                <div key={i} className="aspect-square overflow-hidden" style={{ background: "var(--sf-surface)", borderRadius: "var(--sf-radius)" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.url} alt={image.alt || product.name} loading="lazy" className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <div>
          {product.brand ? (
            <p className="mb-1 text-sm font-semibold uppercase tracking-wide" style={{ color: "var(--sf-muted)" }}>
              {product.brand}
            </p>
          ) : null}
          <h1 className="mb-4 text-3xl font-bold md:text-4xl">{product.name}</h1>
          <AddToCart product={product} />
          {product.description ? (
            <div className="mt-8 border-t pt-6" style={{ borderColor: "var(--sf-border)" }}>
              <h2 className="mb-2 font-semibold">Description</h2>
              <p className="whitespace-pre-line leading-relaxed" style={{ color: "var(--sf-muted)" }}>
                {product.description}
              </p>
            </div>
          ) : null}
          {product.sku ? (
            <p className="mt-4 text-xs" style={{ color: "var(--sf-muted)" }}>
              SKU: {product.sku}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
