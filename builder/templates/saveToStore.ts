/**
 * Saves a built template (or an AI-generated site) into a storefront as drafts.
 * Pages and theme are drafts: nothing changes for shoppers until each page is
 * published. Menus have no draft, so they go live when saved; callers only
 * save them when the merchant asks.
 */

import { merchantApi } from "../merchantApi";
import type { StorefrontSummary } from "../types";
import type { BuiltTemplate } from "./apply";

export interface SaveOptions {
  /** Paths of the built pages to save. */
  paths: string[];
  theme: boolean;
  navigation: boolean;
}

export interface SaveResult {
  saved: string[];
  storefront: StorefrontSummary | null;
}

export async function saveBuiltTemplate(
  storefront: StorefrontSummary,
  built: BuiltTemplate,
  options: SaveOptions,
  { token, onProgress }: { token?: string | null; onProgress?: (message: string) => void } = {},
): Promise<SaveResult> {
  let updated: StorefrontSummary | null = null;
  if (options.theme) {
    onProgress?.("Saving theme…");
    updated = await merchantApi.saveThemeDraft(storefront.id, built.theme);
  }
  const saved: string[] = [];
  for (const page of built.pages.filter(p => options.paths.includes(p.path))) {
    onProgress?.(`Saving ${page.path === "/" ? "home page" : page.path}…`);
    await merchantApi.saveDraft(storefront.id, page.path, page.document, page.title);
    saved.push(page.path);
  }
  if (options.navigation) {
    onProgress?.("Saving menus…");
    updated = await merchantApi.saveNavigation(storefront.id, built.navigation);
    await merchantApi.refreshLiveStore(storefront.id, token);
  }
  return { saved, storefront: updated };
}
