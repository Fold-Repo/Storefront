/**
 * Browser client for the server cart and checkout.
 * Backend: /api/v1/public/storefront/:key/{cart,checkout,orders}
 */

import { publicUrl } from "../catalogApi";
import type { Address, Cart, CheckoutQuote, PaymentMethod, StorefrontOrder } from "../types";

export class CartApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

async function send<T>(method: string, url: string, body?: unknown, auth?: string | null): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) headers.Authorization = `Bearer ${auth}`;
  const res = await fetch(url, {
    method,
    cache: "no-store",
    headers,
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
  paymentMethod?: PaymentMethod;
  note?: string;
  /** This store's address (origin), for the order link in emails. */
  returnOrigin?: string;
  /** Signed in: add the delivery address to the shopper's address book. */
  saveAddress?: boolean;
  /** Send order updates on WhatsApp to customer.phone (needs a country code). */
  whatsappUpdates?: boolean;
}

/** Either where to send the shopper to pay, or that the order is already paid. */
export interface PaymentStart {
  redirectUrl?: string;
  paid?: boolean;
}

export const cartApi = {
  create: (key: string, items: CartItemInput[] = []) => send<Cart>("POST", publicUrl(key, "/cart"), { items }),
  get: (key: string, token: string) => send<Cart>("GET", publicUrl(key, `/cart/${encodeURIComponent(token)}`)),
  add: (key: string, token: string, item: CartItemInput) =>
    send<Cart>("POST", publicUrl(key, `/cart/${encodeURIComponent(token)}/items`), item),
  /** Sets a line's quantity; 0 removes it. */
  set: (key: string, token: string, item: CartItemInput) =>
    send<Cart>("PUT", publicUrl(key, `/cart/${encodeURIComponent(token)}/items`), item),
  applyDiscount: (key: string, token: string, code: string) =>
    send<Cart>("POST", publicUrl(key, `/cart/${encodeURIComponent(token)}/discount`), { code }),
  removeDiscount: (key: string, token: string) => send<Cart>("DELETE", publicUrl(key, `/cart/${encodeURIComponent(token)}/discount`)),
  /** Delivery options for the country plus discount, tax and total, priced by the server. */
  quote: (key: string, input: { cartToken: string; country?: string; deliveryMethod?: string }) =>
    send<CheckoutQuote>("POST", publicUrl(key, "/checkout/quote"), input),
  /** `shopperToken` (signed in) puts the order in the shopper's order history. */
  checkout: (key: string, input: CheckoutInput, shopperToken?: string | null) =>
    send<StorefrontOrder>("POST", publicUrl(key, "/checkout"), input, shopperToken),
  /** Starts card payment; the server only accepts this store's own origin as the return address. */
  pay: (key: string, orderToken: string, returnOrigin: string) =>
    send<PaymentStart>("POST", publicUrl(key, `/orders/${encodeURIComponent(orderToken)}/pay`), { returnOrigin }),
};

/** Sends the shopper to the card payment page, or back to the order when it is already paid. */
export async function startCardPayment(key: string, orderToken: string) {
  const result = await cartApi.pay(key, orderToken, window.location.origin);
  if (result.redirectUrl) window.location.assign(result.redirectUrl);
  else window.location.assign(`/orders/${encodeURIComponent(orderToken)}`);
}

export const PROBLEM_TEXT: Record<string, string> = {
  unavailable: "No longer available — please remove it.",
  choose_option: "Choose an option for this item.",
  out_of_stock: "Out of stock — please remove it.",
  insufficient_stock: "Not enough in stock — lower the quantity.",
  no_price: "This item can't be bought right now.",
};
