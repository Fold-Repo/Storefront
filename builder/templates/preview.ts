/**
 * Fills a built page's data-bound sections (product and category grids) from
 * catalog data already loaded in the browser, so template previews show the
 * merchant's own products without a catalog request per section.
 */

import type { AdminCategory, AdminProduct, CatalogCategory, CatalogProduct, PageDocument } from "../types";

export function toCatalogProduct(p: AdminProduct, currency: string | null, categories: AdminCategory[]): CatalogProduct {
  const category = p.category ? categories.find(c => c.id === p.category!.id) ?? null : null;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    type: p.type,
    price: p.price,
    priceRange: p.priceRange,
    currency,
    image: p.image,
    images: p.images.map(url => ({ url, alt: p.name })),
    category: category ? { id: category.id, slug: category.slug, name: category.name, image: category.image } : null,
    brand: null,
  };
}

const SORTS: Record<string, (a: CatalogProduct, b: CatalogProduct) => number> = {
  newest: (a, b) => b.id - a.id,
  price_asc: (a, b) => (a.price ?? a.priceRange.min ?? Infinity) - (b.price ?? b.priceRange.min ?? Infinity),
  price_desc: (a, b) => (b.price ?? b.priceRange.max ?? -Infinity) - (a.price ?? a.priceRange.max ?? -Infinity),
  name_asc: (a, b) => a.name.localeCompare(b.name),
};

export function withPreviewData(document: PageDocument, products: CatalogProduct[], categories: CatalogCategory[]): PageDocument {
  return {
    ...document,
    content: document.content.map(item => {
      const props = item.props as Record<string, unknown>;
      if (item.type === "ProductGrid") {
        let list = products;
        if (props.source === "category") list = list.filter(p => p.category?.slug === props.category);
        if (props.source === "selected") {
          const slugs = ((props.picked as { slug: string }[] | undefined) ?? []).map(p => p.slug);
          list = slugs.map(slug => products.find(p => p.slug === slug)).filter((p): p is CatalogProduct => Boolean(p));
        } else {
          list = [...list].sort(SORTS[String(props.sort)] ?? SORTS.newest).slice(0, Number(props.limit) || 8);
        }
        return { ...item, props: { ...props, products: list, loadError: null } };
      }
      if (item.type === "CategoryGrid") return { ...item, props: { ...props, categories, loadError: null } };
      return item;
    }),
  } as PageDocument;
}
