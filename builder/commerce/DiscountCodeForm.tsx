"use client";

import { useState, type FormEvent } from "react";
import { formatPrice } from "../catalogApi";
import { useCart } from "./CartProvider";

const fieldStyle = { borderColor: "var(--sf-border)", borderRadius: "var(--sf-radius)" };

/** Discount code box for the cart page and checkout summary. Shows the applied code with a remove button. */
export function DiscountCodeForm() {
  const ctx = useCart();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  if (!ctx?.cart) return null;
  const { cart } = ctx;

  if (cart.discount) {
    return (
      <div className="flex items-center justify-between gap-2 text-sm">
        <span>
          Code <strong>{cart.discount.code}</strong> · −{formatPrice(cart.discount.amount, cart.currency)}
        </span>
        <button type="button" className="underline" disabled={ctx.busy} onClick={() => void ctx.removeDiscount()}>
          Remove
        </button>
      </div>
    );
  }

  if (cart.discountError) {
    return (
      <div className="space-y-1 text-sm">
        <p className="text-red-600">
          {cart.discountError.code}: {cart.discountError.message}
        </p>
        <button type="button" className="underline" disabled={ctx.busy} onClick={() => void ctx.removeDiscount()}>
          Remove code
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button type="button" className="text-sm underline" onClick={() => setOpen(true)}>
        Have a discount code?
      </button>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setError(await ctx.applyDiscount(code.trim()));
  };

  return (
    <form onSubmit={submit} className="space-y-1">
      <div className="flex gap-2">
        <input
          aria-label="Discount code"
          value={code}
          onChange={e => setCode(e.target.value.toUpperCase())}
          maxLength={32}
          autoComplete="off"
          placeholder="Discount code"
          className="h-10 min-w-0 flex-1 border bg-transparent px-3 text-sm uppercase"
          style={fieldStyle}
        />
        <button type="submit" disabled={ctx.busy} className="h-10 border px-4 text-sm font-medium disabled:opacity-50" style={fieldStyle}>
          Apply
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}
    </form>
  );
}
