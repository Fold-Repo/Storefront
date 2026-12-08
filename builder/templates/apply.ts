/**
 * Turns a store template into pages for one merchant: maps the template's
 * category slots to the merchant's categories, fills tokens with the store's
 * name and images, and checks every page against the component registry.
 */

import { storefrontLinks } from "../links";
import { sanitizePage, sanitizeTheme } from "../registry";
import type { MenuItem, Navigation, PageDocument, ThemeSettings } from "../types";
import type { CategoryMapping, StoreTemplate, TemplateContext } from "./types";

const TOKEN = /\{\{\s*(storeName|category|categoryName|categoryLink|categoryImage|productImage)(?::([\w-]+))?\s*\}\}/g;
const WHOLE_TOKEN = new RegExp(`^${TOKEN.source}$`);

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** How well a category name fits a slot: 2 = a keyword is a whole word of the name, 1 = partial, 0 = no fit. */
function fit(name: string, keywords: string[]): number {
  const n = normalize(name);
  const words = new Set(n.split(" "));
  let best = 0;
  for (const keyword of keywords) {
    const k = normalize(keyword);
    if (!k) continue;
    // Plurals: "dress" fits "dresses", "shoes" fits "shoe".
    const singular = k.replace(/(es|s)$/, "");
    if (words.has(k) || words.has(singular) || words.has(`${k}s`) || words.has(`${k}es`) || n === k) best = Math.max(best, 2);
    else if (n.includes(singular) && singular.length >= 4) best = Math.max(best, 1);
  }
  return best;
}

/**
 * Suggested slot -> category mapping: categories whose names fit a slot first,
 * then the remaining categories with the most products, each used once.
 * Slots left over get "" (their sections show all products).
 */
export function suggestMapping(template: StoreTemplate, categories: TemplateContext["categories"]): CategoryMapping {
  const mapping: CategoryMapping = {};
  const used = new Set<string>();
  const candidates = template.categorySlots.flatMap(slot =>
    categories.map(c => ({ slot: slot.id, slug: c.slug, score: fit(c.name, slot.keywords) })).filter(c => c.score > 0),
  );
  candidates.sort((a, b) => b.score - a.score);
  for (const c of candidates) {
    if (mapping[c.slot] !== undefined || used.has(c.slug)) continue;
    mapping[c.slot] = c.slug;
    used.add(c.slug);
  }
  const rest = categories
    .filter(c => !used.has(c.slug) && (c.productCount === undefined || c.productCount > 0))
    .sort((a, b) => (b.productCount ?? 0) - (a.productCount ?? 0));
  for (const slot of template.categorySlots) {
    if (mapping[slot.id] !== undefined) continue;
    const next = rest.shift();
    mapping[slot.id] = next ? next.slug : "";
    if (next) used.add(next.slug);
  }
  return mapping;
}

function tokenValue(ctx: TemplateContext, template: StoreTemplate, mapping: CategoryMapping, name: string, arg?: string): string {
  const category = (slot?: string) => {
    const slug = slot ? mapping[slot] : "";
    return slug ? ctx.categories.find(c => c.slug === slug) ?? null : null;
  };
  switch (name) {
    case "storeName":
      return ctx.storeName;
    case "category":
      return category(arg)?.slug ?? "";
    case "categoryName":
      return category(arg)?.name ?? template.categorySlots.find(s => s.id === arg)?.label ?? "";
    case "categoryLink": {
      const c = category(arg);
      return c ? storefrontLinks.category(c.slug) : "/products";
    }
    case "categoryImage":
      return category(arg)?.image ?? "";
    case "productImage":
      return ctx.productImages[Number(arg) || 0] ?? "";
    default:
      return "";
  }
}

function fill(value: unknown, replace: (name: string, arg?: string) => string): unknown {
  if (typeof value === "string") {
    const whole = value.match(WHOLE_TOKEN);
    if (whole) return replace(whole[1], whole[2]);
    return value.replace(TOKEN, (_m, name: string, arg?: string) => replace(name, arg));
  }
  if (Array.isArray(value)) return value.map(v => fill(v, replace));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, replace)]));
  }
  return value;
}

/** A category-linked menu item whose slot has no category is dropped (it would duplicate "Shop"). */
function mapMenu(items: MenuItem[], mapping: CategoryMapping, replace: (name: string, arg?: string) => string): MenuItem[] {
  const out: MenuItem[] = [];
  for (const item of items) {
    const slot = item.href?.match(/^\{\{\s*categoryLink:([\w-]+)\s*\}\}$/)?.[1];
    if (slot && !mapping[slot]) continue;
    const children = item.children ? mapMenu(item.children, mapping, replace) : undefined;
    if (item.children && !children?.length && !item.href) continue;
    const label = String(fill(item.label, replace)).trim().slice(0, 40);
    if (!label) continue;
    out.push({
      label,
      ...(item.href ? { href: String(fill(item.href, replace)) } : {}),
      ...(children?.length ? { children } : {}),
    });
  }
  return out;
}

export interface BuiltPage {
  path: string;
  title: string;
  document: PageDocument;
}

export interface BuiltTemplate {
  theme: ThemeSettings;
  pages: BuiltPage[];
  navigation: Navigation;
  /** What the registry check changed; empty for a well-formed template. */
  issues: string[];
}

/** The template's pages, theme and menus filled with the merchant's data. */
export function buildTemplate(template: StoreTemplate, ctx: TemplateContext, mapping: CategoryMapping = suggestMapping(template, ctx.categories)): BuiltTemplate {
  const replace = (name: string, arg?: string) => tokenValue(ctx, template, mapping, name, arg);
  const issues: string[] = [];
  const theme = sanitizeTheme(template.theme);
  issues.push(...theme.issues);

  const pages = template.pages.map(page => {
    const content = page.content.map(section => {
      const props = fill(section.props, replace) as Record<string, unknown>;
      // A category grid section with no category mapped shows the whole catalogue instead of nothing.
      if (section.type === "ProductGrid" && props.source === "category" && !props.category) props.source = "all";
      return { type: section.type, props };
    });
    const title = String(fill(page.title, replace));
    const description = page.description ? String(fill(page.description, replace)) : undefined;
    const checked = sanitizePage({ root: { props: { title, ...(description ? { description } : {}) } }, content });
    issues.push(...checked.issues.map(issue => `${page.path} ${issue}`));
    return { path: page.path, title, document: checked.value };
  });

  return {
    theme: theme.value,
    pages,
    navigation: {
      header: mapMenu(template.navigation.header, mapping, replace).slice(0, 12),
      footer: mapMenu(template.navigation.footer, mapping, replace).slice(0, 8),
    },
    issues,
  };
}
