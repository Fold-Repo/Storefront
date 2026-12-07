import type { ReactNode } from "react";
import { CartDrawer } from "../commerce/CartDrawer";
import { googleFontHref, resolveTheme, themeStyle } from "../theme";
import type { StoreChromeData, ThemeSettings } from "../types";
import { StoreFooter, StoreHeader } from "./StoreChrome";

/**
 * Themed page frame: theme variables, font, store header/footer and the cart
 * drawer. Used by builder pages (via the Puck root) and the built-in shop
 * pages (product, catalogue, cart, checkout, order), so they all match.
 */
export function StoreShell({ theme, store, children }: { theme?: ThemeSettings; store?: StoreChromeData; children: ReactNode }) {
  return (
    <div className="sf-root flex min-h-screen flex-col" style={themeStyle(resolveTheme(theme))}>
      {/* React 19 hoists stylesheet links into <head>. */}
      <link rel="stylesheet" href={googleFontHref(theme)} precedence="default" />
      {store ? <StoreHeader {...store} /> : null}
      <main className="flex-1">{children}</main>
      {store ? <StoreFooter {...store} /> : null}
      <CartDrawer />
    </div>
  );
}
