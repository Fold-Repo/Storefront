/**
 * Server renderer for v2 (builder) pages. Re-runs every section's
 * resolveData against the live catalog, then renders with the same config
 * the editor uses.
 */

import { Render, resolveAllData } from "@puckeditor/core";
import { CartProvider } from "./commerce/CartProvider";
import { builderConfig, withTheme } from "./config";
import type { BuilderMetadata, PageDocument, StoreChromeData, ThemeSettings } from "./types";

export async function StorefrontV2Page({
  storefrontKey,
  document,
  theme,
  store,
  preview,
  currency = null,
}: {
  storefrontKey: string;
  document: PageDocument;
  /** Published store theme; falls back to a theme saved on the page by older builds. */
  theme: ThemeSettings | null;
  /** Store name, logo and menus for the header and footer; omitted when the store could not be loaded. */
  store?: StoreChromeData;
  /** Draft preview: shows a banner over the page. */
  preview?: { expired?: boolean };
  /** Store currency, for the cart. */
  currency?: string | null;
}) {
  const metadata: BuilderMetadata = { storefrontKey, store };
  const themed = theme ? withTheme(document, theme) : document;
  const resolved = await resolveAllData(themed, builderConfig, metadata);
  return (
    <CartProvider storefrontKey={storefrontKey} currency={currency}>
      {preview ? <PreviewBanner expired={preview.expired} /> : null}
      <Render config={builderConfig} data={resolved} metadata={metadata} />
    </CartProvider>
  );
}

function PreviewBanner({ expired }: { expired?: boolean }) {
  return (
    <div
      role="status"
      className="bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-black"
    >
      {expired
        ? "This preview link has expired or is not valid. You are seeing the live page."
        : "Preview of unpublished changes. Shoppers can't see this until it's published."}
    </div>
  );
}
