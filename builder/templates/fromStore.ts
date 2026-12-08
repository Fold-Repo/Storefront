/**
 * Turns a merchant's store (its page drafts, theme and menus) into a template
 * body, so it can be saved and applied to another store:
 * - each category the pages or menus use becomes a category slot, and its
 *   slug / link become `{{category:slot}}` / `{{categoryLink:slot}}` tokens;
 * - the store's name becomes `{{storeName}}`;
 * - hand-picked products only exist in this store, so those grids show the
 *   newest products instead.
 */

import { storefrontLinks } from "../links";
import type { MenuItem, Navigation, PageDocument, ThemeSettings } from "../types";
import type { CategorySlot, StoreTemplate, TemplatePage } from "./types";

export type TemplateBody = Pick<StoreTemplate, "theme" | "categorySlots" | "pages" | "navigation">;

export interface StoreSnapshot {
  storeName: string;
  theme: ThemeSettings | null | undefined;
  navigation: Navigation | null | undefined;
  /** Saved pages with their draft documents. */
  pages: { path: string; title: string | null; document: PageDocument }[];
  categories: { slug: string; name: string }[];
}

const slotIdOf = (slug: string) => slug.replace(/-\d+$/, "").replace(/[^a-z0-9-]/gi, "").toLowerCase() || "category";
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function templateFromStore(store: StoreSnapshot): TemplateBody {
  const slots = new Map<string, CategorySlot>();
  const bySlug = new Map(store.categories.map(c => [c.slug, c]));
  const slotFor = (slug: string): string => {
    const existing = slots.get(slug);
    if (existing) return existing.id;
    const category = bySlug.get(slug)!;
    let id = slotIdOf(slug);
    const taken = new Set(Array.from(slots.values()).map(s => s.id));
    for (let n = 2; taken.has(id); n += 1) id = `${slotIdOf(slug)}-${n}`;
    slots.set(slug, { id, label: category.name, keywords: [category.name.toLowerCase()] });
    return id;
  };
  const storeName = store.storeName.trim();
  const nameRe = storeName.length >= 3 ? new RegExp(escapeRegExp(storeName), "g") : null;

  const convert = (value: unknown, key?: string): unknown => {
    if (typeof value === "string") {
      if (key === "category" && bySlug.has(value)) return `{{category:${slotFor(value)}}}`;
      const link = store.categories.find(c => value === storefrontLinks.category(c.slug));
      if (link) return `{{categoryLink:${slotFor(link.slug)}}}`;
      return nameRe ? value.replace(nameRe, "{{storeName}}") : value;
    }
    if (Array.isArray(value)) return value.map(v => convert(v));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, convert(v, k)]));
    return value;
  };

  const pages: TemplatePage[] = store.pages
    .slice()
    .sort((a, b) => (a.path === "/" ? -1 : b.path === "/" ? 1 : a.path.localeCompare(b.path)))
    .map(page => ({
      path: page.path,
      title: String(convert(page.title || (page.path === "/" ? storeName : page.path))),
      content: (page.document.content ?? []).map(section => {
        const { id: _id, ...props } = section.props as Record<string, unknown>; // eslint-disable-line @typescript-eslint/no-unused-vars
        const converted = convert(props) as Record<string, unknown>;
        if (section.type === "ProductGrid" && converted.source === "picked") {
          converted.source = "all";
          converted.picked = [];
        }
        return { type: section.type, props: converted };
      }),
    }));

  const menu = (items: MenuItem[] | undefined): MenuItem[] => (items ?? []).map(item => convert(item) as MenuItem);
  // Menus can add slots too, so read the slots after converting them.
  const navigation = { header: menu(store.navigation?.header), footer: menu(store.navigation?.footer) };

  return {
    theme: store.theme ?? { preset: "classic" },
    categorySlots: Array.from(slots.values()),
    pages,
    navigation,
  };
}
