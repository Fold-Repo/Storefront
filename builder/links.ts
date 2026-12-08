/** Storefront URLs shared by the editor's link picker and the sections that render links. */

export const PRODUCT_PREFIX = "/products/";
export const CATEGORY_PREFIX = "/products?category=";

export const storefrontLinks = {
  product: (slug: string) => `${PRODUCT_PREFIX}${encodeURIComponent(slug)}`,
  category: (slug: string) => `${CATEGORY_PREFIX}${encodeURIComponent(slug)}`,
};
