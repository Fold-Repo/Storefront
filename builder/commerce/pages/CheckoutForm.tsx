"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { formatPrice } from "../../catalogApi";
import type { CheckoutQuote, DeliveryMethod, PaymentMethod } from "../../types";
import { countryOptions } from "../countries";
import { DiscountCodeForm } from "../DiscountCodeForm";
import { CartApiError, PROBLEM_TEXT, cartApi, startCardPayment } from "../cartApi";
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

const CURRENCY_COUNTRY: Record<string, string> = { GBP: "GB", NGN: "NG", USD: "US", EUR: "IE", CAD: "CA", AUD: "AU" };

/** Countries the store delivers to: everywhere if any delivery option is unrestricted. */
function shippingCountries(methods: DeliveryMethod[]) {
  const delivery = methods.filter(m => m.requiresAddress);
  if (!delivery.length || delivery.some(m => !m.countries?.length)) return countryOptions();
  return countryOptions([...new Set(delivery.flatMap(m => m.countries ?? []))]);
}

const PAYMENT_LABEL: Record<PaymentMethod, { title: string; hint: string }> = {
  card: { title: "Pay now by card", hint: "You'll pay securely on Stripe, then come back here." },
  manual: { title: "Pay on delivery or collection", hint: "The store will contact you to confirm your order." },
};

/**
 * Checkout: contact, delivery option, address. Totals shown here are a
 * preview; the server re-prices the cart when the order is placed.
 */
export function CheckoutForm({
  deliveryMethods,
  paymentMethods,
  storeName,
}: {
  deliveryMethods: DeliveryMethod[];
  paymentMethods: PaymentMethod[];
  storeName: string;
}) {
  const ctx = useCart();
  const [method, setMethod] = useState(deliveryMethods[0]?.id ?? "");
  const [payment, setPayment] = useState<PaymentMethod>(paymentMethods[0] ?? "manual");
  const [step, setStep] = useState<"placing" | "paying">("placing");
  const countries = useMemo(() => shippingCountries(deliveryMethods), [deliveryMethods]);
  const [country, setCountry] = useState(() => {
    const guess = CURRENCY_COUNTRY[ctx?.currency ?? ""];
    return countries.some(c => c.code === guess) ? guess : (countries[0]?.code ?? "");
  });
  const [quote, setQuote] = useState<{ key: string; value: CheckoutQuote } | null>(null);
  const cartToken = ctx?.cart?.token;
  // Re-quote whenever anything that changes the price changes.
  const quoteKey = ctx?.cart
    ? [ctx.cart.token, ctx.cart.subtotal, ctx.cart.discount?.code ?? "", ctx.cart.discount?.amount ?? 0, country, method].join("|")
    : "";

  useEffect(() => {
    if (!cartToken || !quoteKey || !ctx) return;
    let active = true;
    cartApi
      .quote(ctx.storefrontKey, { cartToken, country, deliveryMethod: method })
      .then(value => {
        if (!active) return;
        setQuote({ key: quoteKey, value });
        // The chosen option isn't offered for this country: pick the first one that is.
        if (!value.deliveryMethod && value.deliveryMethods[0]) setMethod(value.deliveryMethods[0].id);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // ctx is stable enough for this: only the values in quoteKey change the quote.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey]);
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

  const current = quote?.key === quoteKey ? quote.value : null;
  const options = quote?.value.deliveryMethods ?? deliveryMethods.map(m => ({ ...m, effectivePrice: m.price }));
  const delivery = options.find(m => m.id === method) ?? null;
  const discount = cart.discount?.amount ?? 0;
  // Until the server's quote for these choices arrives, show an estimate without tax.
  const totals = current ?? {
    subtotal: cart.subtotal,
    discount,
    shipping: delivery?.effectivePrice ?? 0,
    tax: 0,
    taxIncluded: false,
    taxLabel: null,
    total: cart.subtotal - discount + (delivery?.effectivePrice ?? 0),
  };
  const total = totals.total;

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
          ? { line1: get("line1"), line2: get("line2"), city: get("city"), postcode: get("postcode"), country }
          : undefined,
        paymentMethod: payment,
        returnOrigin: window.location.origin,
        note: get("note") || undefined,
      });
      const orderUrl = `/orders/${encodeURIComponent(order.token)}`;
      if (payment !== "card") {
        ctx.clear();
        window.location.assign(orderUrl);
        return;
      }
      // Card: the server keeps the cart until payment succeeds, so backing out of payment keeps the items.
      setStep("paying");
      try {
        await startCardPayment(ctx.storefrontKey, order.token);
      } catch {
        window.location.assign(`${orderUrl}?payment=failed`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place your order");
      // Prices, stock or the discount code changed: show the latest cart.
      if (err instanceof CartApiError && (err.code === "CART_CHANGED" || err.code === "DISCOUNT_INVALID")) await ctx.refresh();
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
          <Field label="Country / region">
            <select
              name="country"
              value={country}
              onChange={e => setCountry(e.target.value)}
              autoComplete="country"
              className={inputClass}
              style={{ ...fieldStyle, colorScheme: "light" }}
            >
              {countries.map(c => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          {options.map(m => (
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
              <span className="text-right font-semibold">
                {m.effectivePrice ? formatPrice(m.effectivePrice, cart.currency) : "Free"}
                {m.price && !m.effectivePrice ? (
                  <span className="block text-xs font-normal" style={{ color: "var(--sf-muted)" }}>
                    Free over {formatPrice(m.freeOver ?? 0, cart.currency)}
                  </span>
                ) : null}
              </span>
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
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Town / city">
                <input name="city" required autoComplete="address-level2" maxLength={100} className={inputClass} style={fieldStyle} />
              </Field>
              <Field label="Postcode">
                <input name="postcode" autoComplete="postal-code" maxLength={20} className={inputClass} style={fieldStyle} />
              </Field>
            </div>
          </section>
        ) : null}

        {paymentMethods.length > 1 ? (
          <fieldset className="space-y-3">
            <legend className="mb-3 text-lg font-semibold">Payment</legend>
            {paymentMethods.map(m => (
              <label
                key={m}
                className="flex cursor-pointer items-start gap-3 border p-4"
                style={{ ...fieldStyle, borderColor: m === payment ? "var(--sf-primary)" : "var(--sf-border)" }}
              >
                <input
                  type="radio"
                  name="payment"
                  value={m}
                  checked={m === payment}
                  onChange={() => setPayment(m)}
                  className="mt-1"
                  style={{ accentColor: "var(--sf-primary)", colorScheme: "light" }}
                />
                <span>
                  <span className="block font-medium">{PAYMENT_LABEL[m].title}</span>
                  <span className="block text-sm" style={{ color: "var(--sf-muted)" }}>
                    {PAYMENT_LABEL[m].hint}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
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
          {totals.discount ? (
            <div className="flex justify-between">
              <dt>Discount{cart.discount ? ` (${cart.discount.code})` : ""}</dt>
              <dd>−{formatPrice(totals.discount, cart.currency)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt>Delivery</dt>
            <dd>{totals.shipping ? formatPrice(totals.shipping, cart.currency) : "Free"}</dd>
          </div>
          {totals.tax && !totals.taxIncluded ? (
            <div className="flex justify-between">
              <dt>{totals.taxLabel ?? "Tax"}</dt>
              <dd>{formatPrice(totals.tax, cart.currency)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between pt-1 text-base font-bold">
            <dt>Total</dt>
            <dd>{formatPrice(total, cart.currency)}</dd>
          </div>
          {totals.tax && totals.taxIncluded ? (
            <div className="flex justify-between text-xs" style={{ color: "var(--sf-muted)" }}>
              <dt>Includes {totals.taxLabel ?? "tax"}</dt>
              <dd>{formatPrice(totals.tax, cart.currency)}</dd>
            </div>
          ) : null}
        </dl>
        <DiscountCodeForm />
        <p className="text-xs" style={{ color: "var(--sf-muted)" }}>
          {payment === "card"
            ? "You'll be taken to a secure Stripe page to pay by card."
            : `Payment: you'll pay ${storeName} on delivery or collection. They'll contact you to confirm your order.`}
        </p>
        {error ? (
          <p role="alert" className="text-sm font-medium text-red-600">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={submitting || !cart.canCheckout || !delivery || !current}
          className="w-full py-3 font-semibold disabled:opacity-50"
          style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)", borderRadius: "var(--sf-radius)" }}
        >
          {submitting
            ? step === "paying"
              ? "Opening payment…"
              : "Placing order…"
            : payment === "card"
              ? `Pay ${formatPrice(total, cart.currency)}`
              : "Place order"}
        </button>
        <a href="/cart" className="block text-center text-sm underline">
          Back to cart
        </a>
      </aside>
    </form>
  );
}
