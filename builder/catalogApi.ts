/**
 * Public storefront API client (no auth). Safe on server and in the browser.
 * Backend: GET /api/v1/public/storefront/:key/...
 */

import { API_BASE_URL } from "@/constants/api";
import type {
  CatalogCategory,
  CatalogPage,
  CatalogProduct,
  CatalogProductDetail,
  PageDocument,
  PreviewPage,
  StorefrontOrder,
  StorefrontSummary,
} from "./types";

export class CatalogNotFoundError extends Error {}

type FetchOptions = { revalidate?: number | false; tags?: string[] };

/**
 * Cache tag for everything that changes when a merchant publishes (pages, theme) or
 * edits products and categories. Cleared by POST /api/storefront-v2/revalidate.
 */
export function storefrontCacheTag(key: string): string {
  return `storefront:${key.toLowerCase().replace(/:\d+$/, "")}`;
}

/** Catalog reads carry the store's cache tag, so builder edits show without waiting for the cache window. */
function tagged(key: string, opts?: FetchOptions): FetchOptions {
  return { ...opts, tags: [storefrontCacheTag(key), ...(opts?.tags ?? [])] };
}

function publicUrl(key: string, path: string, params?: Record<string, string | number | undefined | null>) {
  const url = new URL(`${API_BASE_URL}/public/storefront/${encodeURIComponent(key)}${path}`);
  Object.entries(params ?? {}).forEach(([name, value]) => {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(name, String(value));
  });
  return url.toString();
}

export class PreviewLinkError extends Error {}

async function getJson<T>(url: string, { revalidate = 60, tags }: FetchOptions = {}): Promise<T> {
  const init: RequestInit & { next?: { revalidate: number | false; tags?: string[] } } =
    revalidate === 0 ? { cache: "no-store" } : { next: { revalidate, tags } };
  // Server-side only: identifies the storefront server so it bypasses per-IP rate limits.
  // The variable has no NEXT_PUBLIC_ prefix, so it is never bundled for the browser.
  if (typeof window === "undefined" && process.env.STOREFRONT_INTERNAL_KEY) {
    init.headers = { "x-storefront-internal-key": process.env.STOREFRONT_INTERNAL_KEY };
  }
  const res = await fetch(url, init);
  if (res.status === 404) throw new CatalogNotFoundError(url);
  // Only the preview endpoint answers 403; keep the token-bearing URL out of the message.
  if (res.status === 403) throw new PreviewLinkError("Preview link is invalid or has expired");
  if (!res.ok) throw Object.assign(new Error(`Storefront API ${res.status} for ${url}`), { status: res.status });
  return res.json() as Promise<T>;
}

export interface ProductQuery {
  category?: string;
  q?: string;
  sort?: "newest" | "price_asc" | "price_desc" | "name_asc";
  page?: number;
  limit?: number;
}

export { publicUrl };

export const catalogApi = {
  async storefront(key: string, opts?: FetchOptions) {
    return (await getJson<{ data: StorefrontSummary }>(publicUrl(key, ""), { tags: [storefrontCacheTag(key)], ...opts })).data;
  },

  async products(key: string, query: ProductQuery = {}, opts?: FetchOptions) {
    const { data, meta } = await getJson<CatalogPage<CatalogProduct>>(publicUrl(key, "/products", { ...query }), tagged(key, opts));
    return { data, meta };
  },

  async product(key: string, slug: string, opts?: FetchOptions) {
    return (await getJson<{ data: CatalogProductDetail }>(publicUrl(key, `/products/${encodeURIComponent(slug)}`), tagged(key, opts))).data;
  },

  async categories(key: string, opts?: FetchOptions) {
    return (await getJson<{ data: CatalogCategory[] }>(publicUrl(key, "/categories"), tagged(key, opts))).data;
  },

  /** Published builder page, or null when the storefront has none for this path. */
  async publishedPage(key: string, path: string, opts?: FetchOptions) {
    try {
      const res = await getJson<{ data: { path: string; title: string | null; version: number; data: PageDocument } }>(
        publicUrl(key, "/pages", { path }),
        { tags: [storefrontCacheTag(key)], ...opts },
      );
      return res.data;
    } catch (error) {
      if (error instanceof CatalogNotFoundError) return null;
      // 400 = not a valid page path (e.g. /orders/<token>), so there can be no builder page there.
      if ((error as { status?: number }).status === 400) return null;
      throw error;
    }
  },

  /**
   * Order confirmation for whoever holds the order link; null when not found. Never cached.
   * `check` asks the server to confirm an unpaid card payment with the provider (used on return from payment).
   */
  async order(key: string, token: string, { check = false }: { check?: boolean } = {}) {
    try {
      const path = `/orders/${encodeURIComponent(token)}${check ? "?check=1" : ""}`;
      return (await getJson<{ data: StorefrontOrder }>(publicUrl(key, path), { revalidate: 0 })).data;
    } catch (error) {
      if (error instanceof CatalogNotFoundError) return null;
      throw error;
    }
  },

  /** Category by slug, or null. */
  async category(key: string, slug: string, opts?: FetchOptions) {
    try {
      return (await getJson<{ data: CatalogCategory }>(publicUrl(key, `/categories/${encodeURIComponent(slug)}`), tagged(key, opts))).data;
    } catch (error) {
      if (error instanceof CatalogNotFoundError) return null;
      throw error;
    }
  },

  /**
   * Saved draft of a page for a preview link, never cached. Returns null when the page
   * has no draft; throws PreviewLinkError when the token is invalid or expired.
   */
  async previewPage(key: string, path: string, token: string) {
    try {
      return (await getJson<{ data: PreviewPage }>(publicUrl(key, "/preview", { path, token }), { revalidate: 0 })).data;
    } catch (error) {
      if (error instanceof CatalogNotFoundError) return null;
      throw error;
    }
  },
};

export function formatPrice(amount: number | null, currency: string | null): string {
  if (amount === null) return "";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency || "GBP",
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return amount.toFixed(2);
  }
}
