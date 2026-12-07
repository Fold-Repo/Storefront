/**
 * Storefront v2 builder types.
 * A page is a Puck document (JSON): root props carry the theme, `content`
 * is the ordered list of sections. Data-bound sections (e.g. ProductGrid)
 * receive live catalog data through Puck `resolveData`, in the editor and on
 * the server, so the editor shows exactly what ships.
 */

import type { Data } from "@puckeditor/core";

export type ThemePresetId = "classic" | "midnight" | "sunset" | "forest" | "minimal";
export type FontId = "inter" | "poppins" | "playfair" | "dm-sans" | "space-grotesk";
export type RadiusId = "none" | "small" | "medium" | "large";

export interface ThemeSettings {
  preset: ThemePresetId;
  /** Overrides the preset primary colour when set (hex). */
  primaryColor?: string;
  font?: FontId;
  radius?: RadiusId;
}

export interface ThemeTokens {
  primary: string;
  primaryContrast: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  fontFamily: string;
  radius: string;
}

export interface RootProps {
  /** Page <title>. */
  title?: string;
  /** Meta description for search results and link previews. */
  description?: string;
  /** Image used when the page is shared on social media. */
  ogImage?: string;
  /** Ask search engines not to index this page. */
  noIndex?: boolean;
  theme?: ThemeSettings;
}

export type PageDocument = Data<Record<string, Record<string, unknown>>, RootProps>;

/** Passed to every resolveData call (editor and server). */
export interface BuilderMetadata {
  /** Storefront handle (subdomain) or custom domain used by the public API. */
  storefrontKey: string;
}

export interface CatalogImage {
  url: string;
  alt: string;
}

export interface CatalogCategory {
  id: number;
  slug: string;
  name: string;
  image: string | null;
}

export interface CatalogProduct {
  id: number;
  slug: string;
  name: string;
  type: "simple" | "variation";
  price: number | null;
  priceRange: { min: number | null; max: number | null };
  currency: string | null;
  image: string | null;
  images: CatalogImage[];
  category: CatalogCategory | null;
  brand: string | null;
}

export interface CatalogPage<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; pages: number };
}

export interface StorefrontSummary {
  id: number;
  handle: string;
  customDomain: string | null;
  name: string;
  logo: string | null;
  currency: string | null;
  status: "active" | "inactive";
  /** Published store-wide theme (what shoppers see). */
  theme: ThemeSettings | null;
  /** Merchant only: theme being edited; becomes `theme` when a page is published. */
  themeDraft?: ThemeSettings | null;
}

export interface BuilderPageRecord {
  id: number;
  path: string;
  title: string | null;
  version: number;
  publishedAt: string | null;
  updatedAt: string | null;
  hasUnpublishedChanges: boolean;
  draft?: PageDocument;
}
