"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { formatPrice } from "../../catalogApi";
import type { DeliveryMethod } from "../../types";
import { CartApiError, PROBLEM_TEXT, cartApi } from "../cartApi";
import { useCart } from "../CartProvider";

const fieldStyle = { borderColor: "var(--sf-border)", borderRadius: "var(--sf-radius)" };

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hint ? (
        <span className="mt-1 block text-xs" style={{ color: "var(--sf-muted)" }}>
          {hint}
        </span>
      ) : null}
    </label>
  );
}

const inputClass = "h-11 w-full border bg-transparent px-3";

/**
 * Checkout: contact, delivery option, address. Totals shown here are a
 * preview; the server re-prices the cart when the order is placed.
 */
export function CheckoutForm({ deliveryMethods, storeName }: { deliveryMethods: DeliveryMethod[]; storeName: string }) {
  const ctx = useCart();
  const [method, setMethod] = useState(deliveryMethods[0]?.id ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!ctx || ctx.loading) {
    return <p className="mx-auto max-w-5xl px-6 py-10" style={{ color: "var(--sf-muted)" }}>Loading checkout…</p>;
  }
  const { cart } = ctx;
  if (!cart || cart.lines.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-16 text-center">
        <h1 className="mb-4 text-2xl font-bold">Your cart is empty</h1>
        <a href="/products" className="underline">
          Continue shopping
        </a>
      </div>
    );
  }

  const delivery = deliveryMethods.find(m => m.id === method) ?? null;
  const total = cart.subtotal + (delivery?.price ?? 0);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!cart.canCheckout) return setError("Some items in your cart need attention. Please review your cart.");
    const form = new FormData(e.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "").trim();
    setSubmitting(true);
    setError(null);
    try {
      const order = await cartApi.checkout(ctx.storefrontKey, {
        cartToken: cart.token,
        customer: { name: get("name"), email: get("email"), phone: get("phone") || undefined },
        deliveryMethod: method,
        shippingAddress: delivery?.requiresAddress
          ? { line1: get("line1"), line2: get("line2"), city: get("city"), postcode: get("postcode"), country: get("country") }
          : undefined,
        note: get("note") || undefined,
      });
      ctx.clear();
      window.location.assign(`/orders/${encodeURIComponent(order.token)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place your order");
      // Prices or stock changed: show the latest cart.
      if (err instanceof CartApiError && err.code === "CART_CHANGED") await ctx.refresh();
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto grid max-w-5xl gap-10 px-6 py-10 md:grid-cols-[1fr_22rem]">
      <div className="space-y-8">
        <h1 className="text-3xl font-bold">Checkout</h1>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Contact</h2>
          <Field label="Full name">
            <input name="name" required autoComplete="name" maxLength={120} className={inputClass} style={fieldStyle} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" hint="We'll send your order details here.">
              <input name="email" type="email" required autoComplete="email" maxLength={254} className={inputClass} style={fieldStyle} />
            </Field>
            <Field label="Phone (optional)">
              <input name="phone" type="tel" autoComplete="tel" maxLength={30} className={inputClass} style={fieldStyle} />
            </Field>
          </div>
        </section>

        <fieldset className="space-y-3">
          <legend className="mb-3 text-lg font-semibold">Delivery</legend>
          {deliveryMethods.map(m => (
            <label
              key={m.id}
              className="flex cursor-pointer items-center justify-between gap-3 border p-4"
              style={{ ...fieldStyle, borderColor: m.id === method ? "var(--sf-primary)" : "var(--sf-border)" }}
            >
              <span className="flex items-center gap-3">
                <input
                  type="radio"
                  name="delivery"
                  value={m.id}
                  checked={m.id === method}
                  onChange={() => setMethod(m.id)}
                  style={{ accentColor: "var(--sf-primary)", colorScheme: "light" }}
                />
                {m.label}
              </span>
              <span className="font-semibold">{m.price ? formatPrice(m.price, cart.currency) : "Free"}</span>
            </label>
          ))}
        </fieldset>

        {delivery?.requiresAddress ? (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">Delivery address</h2>
            <Field label="Address line 1">
              <input name="line1" required autoComplete="address-line1" maxLength={200} className={inputClass} style={fieldStyle} />
            </Field>
            <Field label="Address line 2 (optional)">
              <input name="line2" autoComplete="address-line2" maxLength={200} className={inputClass} style={fieldStyle} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Town / city">
                <input name="city" required autoComplete="address-level2" maxLength={100} className={inputClass} style={fieldStyle} />
              </Field>
              <Field label="Postcode">
                <input name="postcode" autoComplete="postal-code" maxLength={20} className={inputClass} style={fieldStyle} />
              </Field>
              <Field label="Country">
                <input name="country" required autoComplete="country-name" maxLength={60} className={inputClass} style={fieldStyle} />
              </Field>
            </div>
          </section>
        ) : null}

        <Field label="Order note (optional)">
          <textarea name="note" rows={3} maxLength={1000} className="w-full border bg-transparent p-3" style={fieldStyle} />
        </Field>
      </div>

      <aside className="h-fit space-y-4 border p-5 md:sticky md:top-24" style={{ ...fieldStyle, background: "var(--sf-surface)" }}>
        <h2 className="text-lg font-semibold">Order summary</h2>
        <ul className="space-y-3 text-sm">
          {cart.lines.map(l => (
            <li key={`${l.productId}-${l.variantId ?? 0}`} className="flex justify-between gap-3">
              <span className="min-w-0">
                {l.name}
                {l.variantName ? <span style={{ color: "var(--sf-muted)" }}> · {l.variantName}</span> : null} × {l.quantity}
                {l.problem ? <span className="block text-red-600">{PROBLEM_TEXT[l.problem]}</span> : null}
              </span>
              <span className="shrink-0">{l.lineTotal !== null ? formatPrice(l.lineTotal, cart.currency) : "—"}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t pt-3 text-sm" style={{ borderColor: "var(--sf-border)" }}>
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatPrice(cart.subtotal, cart.currency)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Delivery</dt>
            <dd>{delivery?.price ? formatPrice(delivery.price, cart.currency) : "Free"}</dd>
          </div>
          <div className="flex justify-between pt-1 text-base font-bold">
            <dt>Total</dt>
            <dd>{formatPrice(total, cart.currency)}</dd>
          </div>
        </dl>
        <p className="text-xs" style={{ color: "var(--sf-muted)" }}>
          Payment: you&apos;ll pay {storeName} on delivery or collection. They&apos;ll contact you to confirm your order.
        </p>
        {error ? (
          <p role="alert" className="text-sm font-medium text-red-600">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={submitting || !cart.canCheckout}
          className="w-full py-3 font-semibold disabled:opacity-50"
          style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)", borderRadius: "var(--sf-radius)" }}
        >
          {submitting ? "Placing order…" : "Place order"}
        </button>
        <a href="/cart" className="block text-center text-sm underline">
          Back to cart
        </a>
      </aside>
    </form>
  );
}
