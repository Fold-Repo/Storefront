"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Cart } from "../types";
import { CartApiError, cartApi, type CartItemInput } from "./cartApi";

interface CartContextValue {
  storefrontKey: string;
  currency: string | null;
  cart: Cart | null;
  /** True until the saved cart has been loaded. */
  loading: boolean;
  busy: boolean;
  error: string | null;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  add: (item: CartItemInput) => Promise<boolean>;
  setQuantity: (item: CartItemInput) => Promise<boolean>;
  refresh: () => Promise<void>;
  /** Applies a discount code; resolves to the reason when it can't be used, else null. */
  applyDiscount: (code: string) => Promise<string | null>;
  removeDiscount: () => Promise<void>;
  /** Forget the cart (after an order is placed). */
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

/** Cart state, or null outside a store page (e.g. in the builder canvas). */
export function useCart() {
  return useContext(CartContext);
}

const storageKey = (key: string) => `sf-cart:${key.toLowerCase()}`;

function readToken(key: string): string | null {
  try {
    return window.localStorage.getItem(storageKey(key));
  } catch {
    return null;
  }
}

function writeToken(key: string, token: string | null) {
  try {
    if (token) window.localStorage.setItem(storageKey(key), token);
    else window.localStorage.removeItem(storageKey(key));
  } catch {
    // Private mode etc.: the cart still works for this page view.
  }
}

/**
 * Holds the shopper's server cart. The cart token lives in localStorage per
 * store; prices and stock always come back from the server.
 */
export function CartProvider({ storefrontKey, currency, children }: { storefrontKey: string; currency: string | null; children: ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const tokenRef = useRef<string | null>(null);

  const apply = useCallback(
    (next: Cart | null) => {
      tokenRef.current = next?.token ?? null;
      writeToken(storefrontKey, tokenRef.current);
      setCart(next);
    },
    [storefrontKey],
  );

  const refresh = useCallback(async () => {
    const token = tokenRef.current ?? readToken(storefrontKey);
    if (!token) return;
    try {
      apply(await cartApi.get(storefrontKey, token));
    } catch (e) {
      if (e instanceof CartApiError && e.status === 404) apply(null);
    }
  }, [storefrontKey, apply]);

  useEffect(() => {
    let active = true;
    const token = readToken(storefrontKey);
    if (!token) {
      setLoading(false);
      return;
    }
    cartApi
      .get(storefrontKey, token)
      .then(c => active && apply(c))
      .catch(e => {
        if (active && e instanceof CartApiError && e.status === 404) apply(null);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [storefrontKey, apply]);

  const run = useCallback(
    async (fn: (token: string | null) => Promise<Cart>) => {
      setBusy(true);
      setError(null);
      try {
        apply(await fn(tokenRef.current));
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [apply],
  );

  const add = useCallback(
    (item: CartItemInput) =>
      run(async token => {
        if (!token) return cartApi.create(storefrontKey, [item]);
        try {
          return await cartApi.add(storefrontKey, token, item);
        } catch (e) {
          // Expired cart: start a new one with this item.
          if (e instanceof CartApiError && e.status === 404) return cartApi.create(storefrontKey, [item]);
          throw e;
        }
      }),
    [run, storefrontKey],
  );

  const setQuantity = useCallback(
    (item: CartItemInput) =>
      run(async token => {
        if (!token) throw new Error("Your cart has expired");
        return cartApi.set(storefrontKey, token, item);
      }),
    [run, storefrontKey],
  );

  const clear = useCallback(() => apply(null), [apply]);

  const applyDiscount = useCallback(
    async (code: string) => {
      const token = tokenRef.current;
      if (!token) return "Your cart has expired";
      setBusy(true);
      try {
        apply(await cartApi.applyDiscount(storefrontKey, token, code));
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : "That code isn't valid";
      } finally {
        setBusy(false);
      }
    },
    [apply, storefrontKey],
  );

  const removeDiscount = useCallback(async () => {
    const token = tokenRef.current;
    if (!token) return;
    await run(() => cartApi.removeDiscount(storefrontKey, token));
  }, [run, storefrontKey]);

  const value = useMemo<CartContextValue>(
    () => ({
      storefrontKey,
      currency,
      cart,
      loading,
      busy,
      error,
      drawerOpen,
      setDrawerOpen,
      add,
      setQuantity,
      refresh,
      applyDiscount,
      removeDiscount,
      clear,
    }),
    [storefrontKey, currency, cart, loading, busy, error, drawerOpen, add, setQuantity, refresh, applyDiscount, removeDiscount, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
