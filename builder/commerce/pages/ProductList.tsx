import { ProductCard } from "../../components/ProductGrid";
import { storefrontLinks } from "../../links";
import type { CatalogCategory, CatalogPage, CatalogProduct } from "../../types";

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "name_asc", label: "Name" },
];

/** Built-in catalogue page: category filter, search, sort and pagination. Works without JS (GET form). */
export function ProductList({
  result,
  categories,
  category,
  query,
}: {
  result: CatalogPage<CatalogProduct>;
  categories: CatalogCategory[];
  category: CatalogCategory | null;
  query: { q?: string; sort?: string; page: number };
}) {
  const { data, meta } = result;
  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    if (category) params.set("category", category.slug);
    if (query.q) params.set("q", query.q);
    if (query.sort) params.set("sort", query.sort);
    if (page > 1) params.set("page", String(page));
    const s = params.toString();
    return s ? `/products?${s}` : "/products";
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="mb-6 text-3xl font-bold">{category ? category.name : query.q ? `Results for "${query.q}"` : "Shop"}</h1>

      {categories.length ? (
        <nav aria-label="Categories" className="mb-6 flex flex-wrap gap-2">
          <a
            href="/products"
            aria-current={!category ? "page" : undefined}
            className="border px-4 py-1.5 text-sm font-medium"
            style={chip(!category)}
          >
            All
          </a>
          {categories.map(c => (
            <a
              key={c.id}
              href={storefrontLinks.category(c.slug)}
              aria-current={category?.id === c.id ? "page" : undefined}
              className="border px-4 py-1.5 text-sm font-medium"
              style={chip(category?.id === c.id)}
            >
              {c.name}
            </a>
          ))}
        </nav>
      ) : null}

      <form method="get" action="/products" className="mb-8 flex flex-wrap gap-3" role="search">
        {category ? <input type="hidden" name="category" value={category.slug} /> : null}
        <label className="sr-only" htmlFor="shop-q">
          Search products
        </label>
        <input
          id="shop-q"
          type="search"
          name="q"
          defaultValue={query.q}
          placeholder="Search products"
          className="h-10 min-w-48 flex-1 border bg-transparent px-3"
          style={{ borderColor: "var(--sf-border)", borderRadius: "var(--sf-radius)" }}
        />
        <label className="sr-only" htmlFor="shop-sort">
          Sort by
        </label>
        <select
          id="shop-sort"
          name="sort"
          defaultValue={query.sort || "newest"}
          className="h-10 border bg-transparent px-3"
          style={{ borderColor: "var(--sf-border)", borderRadius: "var(--sf-radius)" }}
        >
          {SORTS.map(s => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="h-10 px-5 text-sm font-semibold"
          style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)", borderRadius: "var(--sf-radius)" }}
        >
          Apply
        </button>
      </form>

      {data.length ? (
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {data.map(p => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <p className="py-16 text-center" style={{ color: "var(--sf-muted)" }}>
          No products found.
        </p>
      )}

      {meta.pages > 1 ? (
        <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-4 text-sm">
          {meta.page > 1 ? (
            <a href={pageHref(meta.page - 1)} className="underline">
              Previous
            </a>
          ) : null}
          <span style={{ color: "var(--sf-muted)" }}>
            Page {meta.page} of {meta.pages}
          </span>
          {meta.page < meta.pages ? (
            <a href={pageHref(meta.page + 1)} className="underline">
              Next
            </a>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

function chip(active: boolean) {
  return {
    borderRadius: "999px",
    borderColor: active ? "var(--sf-primary)" : "var(--sf-border)",
    background: active ? "var(--sf-primary)" : "transparent",
    color: active ? "var(--sf-primary-contrast)" : "var(--sf-text)",
  };
}
