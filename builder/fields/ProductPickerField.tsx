"use client";

import { useState } from "react";
import { ProductResults, useProductSearch } from "./LinkField";
import { fieldLabel, hint, iconButton, input, listRow } from "./fieldStyles";

export interface PickedProduct {
  slug: string;
  /** Shown in the editor list only; the storefront always renders live product data. */
  name: string;
}

export const MAX_PICKED_PRODUCTS = 12;

/** Hand-pick products (search, add, reorder, remove). Value is an ordered list of product slugs. */
export function ProductPickerInput({
  label,
  value,
  onChange,
  readOnly,
}: {
  label: string;
  value: PickedProduct[] | undefined;
  onChange: (value: PickedProduct[]) => void;
  readOnly?: boolean;
}) {
  const picked = value ?? [];
  const [query, setQuery] = useState("");
  const results = useProductSearch(query);
  const full = picked.length >= MAX_PICKED_PRODUCTS;

  const move = (index: number, dir: -1 | 1) => {
    const next = [...picked];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div>
      <div style={fieldLabel}>{label}</div>
      {picked.length ? (
        <ol style={{ listStyle: "none", margin: "0 0 8px", padding: 0, display: "grid", gap: 4 }}>
          {picked.map((p, i) => (
            <li key={p.slug} style={listRow}>
              <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
              <button type="button" style={iconButton} aria-label={`Move ${p.name} up`} disabled={readOnly || i === 0} onClick={() => move(i, -1)}>
                ↑
              </button>
              <button
                type="button"
                style={iconButton}
                aria-label={`Move ${p.name} down`}
                disabled={readOnly || i === picked.length - 1}
                onClick={() => move(i, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                style={iconButton}
                aria-label={`Remove ${p.name}`}
                disabled={readOnly}
                onClick={() => onChange(picked.filter(x => x.slug !== p.slug))}
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p style={{ ...hint, marginTop: 0, marginBottom: 8 }}>No products picked yet.</p>
      )}
      <input
        type="search"
        aria-label="Search products to add"
        style={input}
        value={query}
        placeholder={full ? `Up to ${MAX_PICKED_PRODUCTS} products` : "Search products to add"}
        disabled={readOnly || full}
        onChange={e => setQuery(e.target.value)}
      />
      <ProductResults
        results={results}
        isPicked={p => picked.some(x => x.slug === p.slug)}
        onPick={p => {
          if (full || picked.some(x => x.slug === p.slug)) return;
          onChange([...picked, { slug: p.slug, name: p.name }]);
        }}
      />
    </div>
  );
}
