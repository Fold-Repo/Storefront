/**
 * Server renderer for v2 (builder) pages. Re-runs every section's
 * resolveData against the live catalog, then renders with the same config
 * the editor uses.
 */

import { Render, resolveAllData } from "@puckeditor/core";
import { builderConfig, withTheme } from "./config";
import type { BuilderMetadata, PageDocument, ThemeSettings } from "./types";

export async function StorefrontV2Page({
  storefrontKey,
  document,
  theme,
}: {
  storefrontKey: string;
  document: PageDocument;
  /** Published store theme; falls back to a theme saved on the page by older builds. */
  theme: ThemeSettings | null;
}) {
  const metadata: BuilderMetadata = { storefrontKey };
  const themed = theme ? withTheme(document, theme) : document;
  const resolved = await resolveAllData(themed, builderConfig, metadata);
  return <Render config={builderConfig} data={resolved} metadata={metadata} />;
}
