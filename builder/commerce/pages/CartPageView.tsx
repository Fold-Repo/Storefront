"use client";

import { formatPrice } from "../../catalogApi";
import { CartLines } from "../CartLines";
import { DiscountCodeForm } from "../DiscountCodeForm";
import { useCart } from "../CartProvider";

export function CartPageView() {
  const ctx = useCart();
  const cart = ctx?.cart;
  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="mb-6 text-3xl font-bold">Your cart</h1>
      {ctx?.loading ? (
        <p style={{ color: "var(--sf-muted)" }}>Loading your cart…</p>
      ) : !cart || cart.lines.length === 0 ? (
        <div className="py-16 text-center">
          <p className="mb-6" style={{ color: "var(--sf-muted)" }}>
            Your cart is empty.
          </p>
          <a
            href="/products"
            className="inline-block px-6 py-3 font-semibold"
            style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)", borderRadius: "var(--sf-radius)" }}
          >
            Start shopping
          </a>
        </div>
      ) : (
        <div className="grid gap-10 md:grid-cols-[1fr_18rem]">
          <div>
            {ctx?.error ? (
              <p role="alert" className="mb-3 text-sm text-red-600">
                {ctx.error}
              </p>
            ) : null}
            <CartLines cart={cart} />
          </div>
          <aside className="h-fit border p-5" style={{ borderColor: "var(--sf-border)", borderRadius: "var(--sf-radius)", background: "var(--sf-surface)" }}>
            <div className="mb-1 flex justify-between">
              <span>Subtotal</span>
              <span>{formatPrice(cart.subtotal, cart.currency)}</span>
            </div>
            {cart.discount ? (
              <div className="mb-1 flex justify-between">
                <span>Discount</span>
                <span>−{formatPrice(cart.discount.amount, cart.currency)}</span>
              </div>
            ) : null}
            <div className="mb-1 flex justify-between font-semibold">
              <span>Total</span>
              <span>{formatPrice(cart.total ?? cart.subtotal, cart.currency)}</span>
            </div>
            <p className="mb-4 text-sm" style={{ color: "var(--sf-muted)" }}>
              Delivery and any tax are calculated at checkout.
            </p>
            <div className="mb-4">
              <DiscountCodeForm />
            </div>
            {cart.canCheckout ? (
              <a
                href="/checkout"
                className="block py-3 text-center font-semibold"
                style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)", borderRadius: "var(--sf-radius)" }}
              >
                Checkout
              </a>
            ) : (
              <p className="text-sm font-medium text-red-600">Fix the items marked above to check out.</p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
