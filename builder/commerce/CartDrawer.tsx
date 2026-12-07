"use client";

import { useEffect, useRef } from "react";
import { formatPrice } from "../catalogApi";
import { CartLines } from "./CartLines";
import { useCart } from "./CartProvider";

/** Slide-over cart (native modal dialog: focus trap, Esc to close). */
export function CartDrawer() {
  const ctx = useCart();
  const ref = useRef<HTMLDialogElement>(null);
  const open = ctx?.drawerOpen ?? false;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  if (!ctx) return null;
  const { cart, setDrawerOpen, error } = ctx;
  const empty = !cart || cart.lines.length === 0;

  return (
    <dialog
      ref={ref}
      aria-label="Your cart"
      onClose={() => setDrawerOpen(false)}
      onClick={e => e.target === e.currentTarget && setDrawerOpen(false)}
      className="fixed inset-y-0 left-auto right-0 m-0 h-full max-h-none w-full max-w-md p-0 backdrop:bg-black/40"
      style={{ background: "var(--sf-bg)", color: "var(--sf-text)", fontFamily: "var(--sf-font)" }}
    >
      {open ? (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: "var(--sf-border)" }}>
            <h2 className="text-lg font-bold">Your cart</h2>
            <button type="button" aria-label="Close cart" onClick={() => setDrawerOpen(false)} className="rounded p-1 text-xl leading-none hover:opacity-70">
              ✕
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5">
            {error ? (
              <p role="alert" className="mt-4 text-sm text-red-600">
                {error}
              </p>
            ) : null}
            {empty ? <p className="py-16 text-center" style={{ color: "var(--sf-muted)" }}>Your cart is empty.</p> : <CartLines cart={cart} compact />}
          </div>
          {!empty ? (
            <div className="border-t px-5 py-4" style={{ borderColor: "var(--sf-border)" }}>
              <div className="mb-1 flex justify-between font-semibold">
                <span>Subtotal</span>
                <span>{formatPrice(cart.subtotal, cart.currency)}</span>
              </div>
              <p className="mb-4 text-sm" style={{ color: "var(--sf-muted)" }}>
                Delivery is calculated at checkout.
              </p>
              <a
                href="/checkout"
                aria-disabled={!cart.canCheckout}
                onClick={e => !cart.canCheckout && e.preventDefault()}
                className={`block py-3 text-center font-semibold ${cart.canCheckout ? "" : "pointer-events-none opacity-50"}`}
                style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)", borderRadius: "var(--sf-radius)" }}
              >
                Checkout
              </a>
              <a href="/cart" className="mt-3 block text-center text-sm underline">
                View cart
              </a>
            </div>
          ) : (
            <div className="px-5 pb-6">
              <a
                href="/products"
                className="block py-3 text-center font-semibold"
                style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)", borderRadius: "var(--sf-radius)" }}
              >
                Start shopping
              </a>
            </div>
          )}
        </div>
      ) : null}
    </dialog>
  );
}
