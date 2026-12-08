"use client";

import { Render } from "@puckeditor/core";
import { builderConfig, withTheme } from "../config";
import type { BuilderMetadata, CatalogCategory, CatalogProduct, Navigation, PageDocument, StorefrontSummary, ThemeSettings } from "../types";
import { withPreviewData } from "./preview";

/** A page rendered with the real section components, filled with the merchant's products. */
export function TemplatePreview({
  storefront,
  document,
  theme,
  navigation,
  products,
  categories,
  scale = 1,
  height,
}: {
  storefront: StorefrontSummary;
  document: PageDocument;
  theme: ThemeSettings;
  navigation: Navigation;
  products: CatalogProduct[];
  categories: CatalogCategory[];
  /** < 1 renders a desktop-width page shrunk into a thumbnail. */
  scale?: number;
  /** Visible height in px of a scaled thumbnail. */
  height?: number;
}) {
  const metadata: BuilderMetadata = {
    storefrontKey: storefront.handle,
    store: { name: storefront.name, logo: storefront.logo, navigation, accounts: storefront.accounts },
  };
  const data = withTheme(withPreviewData(document, products, categories), theme);
  const page = <Render config={builderConfig} data={data} metadata={metadata} />;
  if (scale === 1) return page;
  const width = 1280;
  return (
    <div aria-hidden className="pointer-events-none relative overflow-hidden" style={{ height }}>
      <div inert style={{ width, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        {page}
      </div>
    </div>
  );
}
