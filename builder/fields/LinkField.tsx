"use client";

import { useEffect, useId, useState } from "react";
import { catalogApi } from "../catalogApi";
import { useBuilderEditor } from "../editorContext";
import { merchantApi } from "../merchantApi";
import { CATEGORY_PREFIX, PRODUCT_PREFIX, storefrontLinks } from "../links";
import type { BuilderPageRecord, CatalogCategory, CatalogProduct } from "../types";
import { fieldLabel, hint, input } from "./fieldStyles";
import { useDebounced } from "./useDebounced";

type LinkKind = "page" | "product" | "category" | "custom";

function kindOf(value: string | undefined, pages: BuilderPageRecord[]): LinkKind {
  if (!value) return "page";
  if (value.startsWith(CATEGORY_PREFIX)) return "category";
  if (value.startsWith(PRODUCT_PREFIX)) return "product";
  if (value.startsWith("/") && (pages.length === 0 || pages.some(p => p.path === value))) return "page";
  return "custom";
}

/**
 * Link picker: choose one of the store's pages, a product, a category, or type
 * any URL. The value is always a plain href string, so older documents that
 * stored a typed URL keep working.
 */
export function LinkFieldInput({
  label,
  value,
  onChange,
  readOnly,
}: {
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  readOnly?: boolean;
}) {
  const editor = useBuilderEditor();
  const kindId = useId();
  const valueId = useId();
  const [pages, setPages] = useState<BuilderPageRecord[]>([]);
  const [kind, setKind] = useState<LinkKind>(() => kindOf(value, []));

  useEffect(() => {
    if (!editor) return;
    let active = true;
    merchantApi
      .listPages(editor.storefrontId)
      .then(list => {
        if (!active) return;
        setPages(list);
        setKind(current => (current === "page" || current === "custom" ? kindOf(value, list) : current));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // Only on mount: `value` is read once to pick the initial tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor?.storefrontId]);

  const pageOptions = pages.some(p => p.path === "/") ? pages : [{ path: "/", title: "Home" } as BuilderPageRecord, ...pages];

  return (
    <div>
      <label htmlFor={kindId} style={{ ...fieldLabel, display: "block" }}>
        {label}
      </label>
      <select
        id={kindId}
        style={{ ...input, marginBottom: 8 }}
        value={kind}
        disabled={readOnly}
        onChange={e => setKind(e.target.value as LinkKind)}
      >
        <option value="page">A page in my store</option>
        <option value="product">A product</option>
        <option value="category">A category</option>
        <option value="custom">Custom URL</option>
      </select>

      {kind === "page" && (
        <select id={valueId} aria-label="Page" style={input} value={value ?? ""} disabled={readOnly} onChange={e => onChange(e.target.value)}>
          <option value="">Choose a page</option>
          {pageOptions.map(p => (
            <option key={p.path} value={p.path}>
              {p.title || p.path} ({p.path})
            </option>
          ))}
        </select>
      )}
      {kind === "product" && <ProductLinkPicker value={value} onChange={onChange} readOnly={readOnly} />}
      {kind === "category" && <CategoryLinkPicker value={value} onChange={onChange} readOnly={readOnly} />}
      {kind === "custom" && (
        <input
          id={valueId}
          aria-label="URL"
          style={input}
          value={value ?? ""}
          placeholder="https://example.com or /contact"
          readOnly={readOnly}
          onChange={e => onChange(e.target.value)}
        />
      )}
      {value ? <p style={hint}>Links to {value}</p> : null}
    </div>
  );
}

function CategoryLinkPicker({ value, onChange, readOnly }: { value?: string; onChange: (v: string) => void; readOnly?: boolean }) {
  const editor = useBuilderEditor();
  const [categories, setCategories] = useState<CatalogCategory[] | null>(null);

  useEffect(() => {
    if (!editor) return;
    let active = true;
    catalogApi
      .categories(editor.storefrontKey, { revalidate: 0 })
      .then(list => active && setCategories(list))
      .catch(() => active && setCategories([]));
    return () => {
      active = false;
    };
  }, [editor]);

  return (
    <select aria-label="Category" style={input} value={value ?? ""} disabled={readOnly || !categories} onChange={e => onChange(e.target.value)}>
      <option value="">{categories === null ? "Loading…" : categories.length ? "Choose a category" : "No categories yet"}</option>
      {(categories ?? []).map(c => (
        <option key={c.id} value={storefrontLinks.category(c.slug)}>
          {c.name}
        </option>
      ))}
    </select>
  );
}

function ProductLinkPicker({ value, onChange, readOnly }: { value?: string; onChange: (v: string) => void; readOnly?: boolean }) {
  const [query, setQuery] = useState("");
  const results = useProductSearch(query);
  const current = value?.startsWith(PRODUCT_PREFIX) ? decodeURIComponent(value.slice(PRODUCT_PREFIX.length)) : null;

  return (
    <div>
      <input
        type="search"
        aria-label="Search products"
        style={input}
        value={query}
        placeholder={current ? `Selected: ${current} · search to change` : "Search products"}
        readOnly={readOnly}
        onChange={e => setQuery(e.target.value)}
      />
      <ProductResults results={results} onPick={p => onChange(storefrontLinks.product(p.slug))} />
    </div>
  );
}

/** Debounced search against the public catalog of the storefront being edited. */
export function useProductSearch(query: string) {
  const editor = useBuilderEditor();
  const debounced = useDebounced(query.trim(), 250);
  const [state, setState] = useState<{ query: string; items: CatalogProduct[] | null; error: string | null }>({
    query: "",
    items: null,
    error: null,
  });

  useEffect(() => {
    if (!editor || !debounced) return;
    let active = true;
    catalogApi
      .products(editor.storefrontKey, { q: debounced, limit: 8 }, { revalidate: 0 })
      .then(({ data }) => active && setState({ query: debounced, items: data, error: null }))
      .catch(e => active && setState({ query: debounced, items: [], error: e instanceof Error ? e.message : "Search failed" }));
    return () => {
      active = false;
    };
  }, [editor, debounced]);

  if (!debounced) return { status: "idle" as const };
  if (state.query !== debounced) return { status: "loading" as const };
  if (state.error) return { status: "error" as const, error: state.error };
  return { status: "done" as const, items: state.items ?? [] };
}

export function ProductResults({
  results,
  onPick,
  isPicked,
}: {
  results: ReturnType<typeof useProductSearch>;
  onPick: (product: CatalogProduct) => void;
  isPicked?: (product: CatalogProduct) => boolean;
}) {
  if (results.status === "idle") return null;
  if (results.status === "loading") return <p style={hint}>Searching…</p>;
  if (results.status === "error") return <p style={hint}>Search failed: {results.error}</p>;
  if (!results.items.length) return <p style={hint}>No matching products.</p>;
  return (
    <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0, display: "grid", gap: 4 }}>
      {results.items.map(p => {
        const picked = isPicked?.(p) ?? false;
        return (
          <li key={p.id}>
            <button
              type="button"
              disabled={picked}
              onClick={() => onPick(p)}
              style={{
                display: "flex",
                width: "100%",
                alignItems: "center",
                gap: 8,
                padding: 6,
                border: "1px solid #e4e4e7",
                borderRadius: 6,
                background: picked ? "#f4f4f5" : "#fff",
                cursor: picked ? "default" : "pointer",
                textAlign: "left",
                fontSize: 13,
                color: "#111",
              }}
            >
              <span style={{ width: 28, height: 28, borderRadius: 4, background: "#f4f4f5", overflow: "hidden", flexShrink: 0 }}>
                {p.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : null}
              </span>
              <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
              {picked ? <span style={{ fontSize: 11, color: "#71717a" }}>Added</span> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
