import type { ReactNode } from "react";
import { StoreShell } from "../../components/StoreShell";
import type { StoreChromeData, ThemeSettings } from "../../types";
import { CartProvider } from "../CartProvider";

/** Cart state + themed store frame for a store page. */
export function ShopFrame({
  storefrontKey,
  currency,
  theme,
  store,
  children,
}: {
  storefrontKey: string;
  currency: string | null;
  theme?: ThemeSettings;
  store?: StoreChromeData;
  children: ReactNode;
}) {
  return (
    <CartProvider storefrontKey={storefrontKey} currency={currency}>
      <StoreShell theme={theme} store={store}>
        {children}
      </StoreShell>
    </CartProvider>
  );
}
