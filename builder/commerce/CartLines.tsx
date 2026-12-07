"use client";

import { formatPrice } from "../catalogApi";
import { storefrontLinks } from "../links";
import type { Cart } from "../types";
import { PROBLEM_TEXT } from "./cartApi";
import { useCart } from "./CartProvider";

/** Cart lines with quantity steppers; shared by the drawer and the cart page. */
export function CartLines({ cart, compact }: { cart: Cart; compact?: boolean }) {
  const ctx = useCart();
  const busy = ctx?.busy ?? true;
  return (
    <ul className="divide-y" style={{ borderColor: "var(--sf-border)" }}>
      {cart.lines.map(line => {
        const key = `${line.productId}-${line.variantId ?? 0}`;
        const set = (quantity: number) => ctx?.setQuantity({ productId: line.productId, variantId: line.variantId, quantity });
        const maxed = line.quantity >= 99 || (line.available !== null && line.quantity >= line.available);
        return (
          <li key={key} className="flex gap-4 py-4" style={{ borderColor: "var(--sf-border)" }}>
            <div
              className={`${compact ? "h-16 w-16" : "h-24 w-24"} shrink-0 overflow-hidden`}
              style={{ background: "var(--sf-surface)", borderRadius: "var(--sf-radius)" }}
            >
              {line.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={line.image} alt="" className="h-full w-full object-cover" />
              ) : null}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {line.slug ? (
                    <a href={storefrontLinks.product(line.slug)} className="font-semibold hover:underline">
                      {line.name}
                    </a>
                  ) : (
                    <span className="font-semibold">{line.name}</span>
                  )}
                  {line.variantName ? (
                    <p className="text-sm" style={{ color: "var(--sf-muted)" }}>
                      {line.variantName}
                    </p>
                  ) : null}
                </div>
                <span className="shrink-0 font-semibold">{line.lineTotal !== null ? formatPrice(line.lineTotal, cart.currency) : "—"}</span>
              </div>
              {line.problem ? (
                <p role="alert" className="mt-1 text-sm font-medium text-red-600">
                  {PROBLEM_TEXT[line.problem]}
                  {line.problem === "insufficient_stock" && line.available !== null ? ` Only ${line.available} left.` : ""}
                </p>
              ) : null}
              <div className="mt-2 flex items-center gap-3">
                <div className="inline-flex items-center border" style={{ borderColor: "var(--sf-border)", borderRadius: "var(--sf-radius)" }}>
                  <button
                    type="button"
                    aria-label={`Decrease quantity of ${line.name}`}
                    disabled={busy}
                    onClick={() => set(line.quantity - 1)}
                    className="h-8 w-8 disabled:opacity-40"
                  >
                    −
                  </button>
                  <span aria-live="polite" aria-label={`Quantity ${line.quantity}`} className="w-8 text-center text-sm">
                    {line.quantity}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase quantity of ${line.name}`}
                    disabled={busy || maxed}
                    onClick={() => set(line.quantity + 1)}
                    className="h-8 w-8 disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
                <button type="button" disabled={busy} onClick={() => set(0)} className="text-sm underline disabled:opacity-40" style={{ color: "var(--sf-muted)" }}>
                  Remove
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
