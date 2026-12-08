/**
 * Templates from the database, turned into the same StoreTemplate shape as
 * the code templates. The body is only shape-checked here; buildTemplate runs
 * every page through the section registry before anything is shown or saved.
 */

import type { StoredTemplate } from "../types";
import { NICHES, type NicheId, type StoreTemplate } from "./types";

const isObject = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v);

export interface GalleryTemplate extends StoreTemplate {
  /** Set for database templates. */
  stored?: { id: number; shared: boolean; mine: boolean; status: StoredTemplate["status"] };
}

/** A usable StoreTemplate, or null when the stored body is malformed. */
export function fromStoredTemplate(row: StoredTemplate): GalleryTemplate | null {
  const body = row.template;
  if (!isObject(body) || !isObject(body.theme) || !Array.isArray(body.pages) || !body.pages.length) return null;
  const nav = isObject(body.navigation) ? body.navigation : {};
  const pages = body.pages.filter(
    (p): p is StoreTemplate["pages"][number] => isObject(p) && typeof p.path === "string" && typeof p.title === "string" && Array.isArray(p.content),
  );
  if (!pages.length || pages[0].path !== "/") return null;
  return {
    id: `db-${row.id}`,
    name: row.name,
    niche: (NICHES.some(n => n.id === row.niche) ? row.niche : "general") as NicheId,
    tagline: row.tagline,
    theme: body.theme as unknown as StoreTemplate["theme"], // buildTemplate checks it (sanitizeTheme)
    categorySlots: Array.isArray(body.categorySlots)
      ? body.categorySlots.filter((s): s is StoreTemplate["categorySlots"][number] => isObject(s) && typeof s.id === "string" && typeof s.label === "string")
          .map(s => ({ ...s, keywords: Array.isArray(s.keywords) ? s.keywords : [] }))
      : [],
    pages,
    navigation: { header: Array.isArray(nav.header) ? nav.header : [], footer: Array.isArray(nav.footer) ? nav.footer : [] },
    stored: { id: row.id, shared: row.shared, mine: row.mine, status: row.status },
  };
}
