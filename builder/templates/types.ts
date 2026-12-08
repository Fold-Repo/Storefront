/**
 * Store templates: a theme, a set of pages and menus for one niche.
 *
 * Templates are data. Text may contain tokens that are filled from the
 * merchant's store when the template is applied (see apply.ts):
 * - `{{storeName}}`                 the store's name
 * - `{{category:<slot>}}`           slug of the merchant category mapped to a slot ("" if none)
 * - `{{categoryName:<slot>}}`       its name (the slot's label if none)
 * - `{{categoryLink:<slot>}}`       link to it (the shop page if none)
 * - `{{categoryImage:<slot>}}`      its image ("" if none)
 * - `{{productImage:<n>}}`          image of the merchant's n-th newest product ("" if none)
 * A whole-value token is replaced by its value; tokens inside text are replaced in place.
 */

import type { Navigation, ThemeSettings } from "../types";

export type NicheId = "fashion" | "food" | "electronics" | "beauty" | "home" | "general";

export const NICHES: { id: NicheId; label: string }[] = [
  { id: "fashion", label: "Fashion" },
  { id: "food", label: "Food & drink" },
  { id: "electronics", label: "Electronics" },
  { id: "beauty", label: "Beauty" },
  { id: "home", label: "Home & living" },
  { id: "general", label: "Any store" },
];

/** A place in the template that shows one of the merchant's categories. */
export interface CategorySlot {
  id: string;
  label: string;
  /** Category names that fit this slot, lower case; used to suggest a mapping. */
  keywords: string[];
}

export interface TemplateSection {
  type: string;
  props: Record<string, unknown>;
}

export interface TemplatePage {
  path: string;
  title: string;
  description?: string;
  content: TemplateSection[];
}

export interface StoreTemplate {
  id: string;
  name: string;
  niche: NicheId;
  /** One line shown in the gallery. */
  tagline: string;
  theme: ThemeSettings;
  categorySlots: CategorySlot[];
  /** The first page must be the home page ("/"). */
  pages: TemplatePage[];
  navigation: Navigation;
}

/** The merchant's data a template is filled with. */
export interface TemplateContext {
  storeName: string;
  categories: { slug: string; name: string; image: string | null; productCount?: number }[];
  /** Image URLs of the newest products, newest first. */
  productImages: string[];
}

/** Slot id -> merchant category slug, or "" for "no category" (sections fall back to all products). */
export type CategoryMapping = Record<string, string>;
