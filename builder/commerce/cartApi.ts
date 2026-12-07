/**
 * Browser client for the server cart and checkout.
 * Backend: /api/v1/public/storefront/:key/{cart,checkout,orders}
 */

import { publicUrl } from "../catalogApi";
import type { Address, Cart, StorefrontOrder } from "../types";

export class CartApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

async function send<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as { data?: T; error?: string; code?: string } | null;
  if (!res.ok || !json?.data) {
    throw new CartApiError(json?.error || "Something went wrong. Please try again.", res.status, json?.code);
  }
  return json.data;
}

export interface CartItemInput {
  productId: number;
  variantId?: number | null;
  quantity: number;
}

export interface CheckoutInput {
  cartToken: string;
  customer: { name: string; email: string; phone?: string };
  shippingAddress?: Address;
  deliveryMethod: string;
  note?: string;
}

export const cartApi = {
  create: (key: string, items: CartItemInput[] = []) => send<Cart>("POST", publicUrl(key, "/cart"), { items }),
  get: (key: string, token: string) => send<Cart>("GET", publicUrl(key, `/cart/${encodeURIComponent(token)}`)),
  add: (key: string, token: string, item: CartItemInput) =>
    send<Cart>("POST", publicUrl(key, `/cart/${encodeURIComponent(token)}/items`), item),
  /** Sets a line's quantity; 0 removes it. */
  set: (key: string, token: string, item: CartItemInput) =>
    send<Cart>("PUT", publicUrl(key, `/cart/${encodeURIComponent(token)}/items`), item),
  checkout: (key: string, input: CheckoutInput) => send<StorefrontOrder>("POST", publicUrl(key, "/checkout"), input),
};

export const PROBLEM_TEXT: Record<string, string> = {
  unavailable: "No longer available — please remove it.",
  choose_option: "Choose an option for this item.",
  out_of_stock: "Out of stock — please remove it.",
  insufficient_stock: "Not enough in stock — lower the quantity.",
  no_price: "This item can't be bought right now.",
};
