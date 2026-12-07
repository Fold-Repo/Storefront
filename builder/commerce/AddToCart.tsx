"use client";

import { useId, useState } from "react";
import { formatPrice } from "../catalogApi";
import type { CatalogProductDetail } from "../types";
import { useCart } from "./CartProvider";

/** Variant picker, quantity and Add to cart for the product page. */
export function AddToCart({ product }: { product: CatalogProductDetail }) {
  const ctx = useCart();
  const groupId = useId();
  const isVariation = product.type === "variation" && product.variants.length > 0;
  const firstAvailable = product.variants.find(v => v.inStock !== false) ?? null;
  const [variantId, setVariantId] = useState<number | null>(isVariation ? (firstAvailable?.id ?? null) : null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const variant = product.variants.find(v => v.id === variantId) ?? null;
  const price = isVariation ? (variant?.price ?? product.price) : product.price;
  const soldOut = isVariation ? !product.variants.some(v => v.inStock !== false) : false;
  const canAdd = Boolean(ctx) && price !== null && !soldOut && (!isVariation || (variant && variant.inStock !== false));

  const add = async () => {
    if (!ctx || !canAdd) return;
    setAdded(false);
    if (await ctx.add({ productId: product.id, variantId, quantity })) {
      setAdded(true);
      ctx.setDrawerOpen(true);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-2xl font-bold" style={{ color: "var(--sf-primary)" }}>
        {price !== null ? formatPrice(price, product.currency) : "Price on request"}
      </p>

      {isVariation ? (
        <fieldset>
          <legend id={groupId} className="mb-2 text-sm font-semibold">
            {product.variants[0]?.option.type || "Option"}
          </legend>
          <div className="flex flex-wrap gap-2">
            {product.variants.map(v => {
              const active = v.id === variantId;
              const out = v.inStock === false;
              return (
                <label
                  key={v.id}
                  className={`cursor-pointer border px-4 py-2 text-sm font-medium ${out ? "cursor-not-allowed line-through opacity-50" : ""}`}
                  style={{
                    borderRadius: "var(--sf-radius)",
                    borderColor: active ? "var(--sf-primary)" : "var(--sf-border)",
                    boxShadow: active ? "inset 0 0 0 1px var(--sf-primary)" : undefined,
                  }}
                >
                  <input
                    type="radio"
                    name={groupId}
                    className="sr-only"
                    checked={active}
                    disabled={out}
                    onChange={() => setVariantId(v.id)}
                  />
                  {v.option.value || v.name}
                  {out ? <span className="sr-only"> (sold out)</span> : null}
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <label className="sr-only" htmlFor={`${groupId}-qty`}>
          Quantity
        </label>
        <select
          id={`${groupId}-qty`}
          value={quantity}
          onChange={e => setQuantity(Number(e.target.value))}
          className="h-12 border bg-transparent px-3"
          style={{ borderColor: "var(--sf-border)", borderRadius: "var(--sf-radius)" }}
        >
          {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={add}
          disabled={!canAdd || ctx?.busy}
          className="h-12 min-w-48 flex-1 px-6 font-semibold disabled:opacity-50"
          style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)", borderRadius: "var(--sf-radius)" }}
        >
          {soldOut ? "Sold out" : ctx?.busy ? "Adding…" : "Add to cart"}
        </button>
      </div>
      <p role="status" className="text-sm" style={{ color: "var(--sf-muted)" }}>
        {ctx?.error ?? (added ? "Added to your cart." : "")}
      </p>
    </div>
  );
}
