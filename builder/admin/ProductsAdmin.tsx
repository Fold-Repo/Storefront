"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { apiErrorMessage, merchantApi } from "../merchantApi";
import { formatPrice } from "../catalogApi";
import { storefrontUrl } from "../storefrontUrl";
import { useDebounced } from "../fields/useDebounced";
import type {
  AdminCategory,
  AdminProduct,
  AdminProductInput,
  PageMeta,
  ProductStatus,
  StorefrontSummary,
} from "../types";
import { uploadFile } from "@/services/auth";
import { useAuth } from "@/contexts/AuthContext";
import { button, card, fieldInput, primaryButton } from "./AdminShell";

const MAX_IMAGES = 8;
const filterInput = "rounded border bg-white px-3 py-2 text-sm";

/** Products on the merchant's store: the same products the POS sells. */
export function ProductsAdmin({
  storefront,
}: {
  storefront: StorefrontSummary;
}) {
  const { token } = useAuth();
  const [categories, setCategories] = useState<AdminCategory[] | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<number | "">("");
  const [status, setStatus] = useState<ProductStatus | "">("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<{
    products: AdminProduct[];
    meta: PageMeta;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminProduct | "new" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const q = useDebounced(query.trim(), 250);

  useEffect(() => {
    merchantApi
      .listCategories(storefront.id)
      .then(setCategories)
      .catch((e) => setError(apiErrorMessage(e, "Could not load categories")));
  }, [storefront.id]);

  const load = useCallback(() => {
    merchantApi
      .listProducts(storefront.id, {
        q: q || undefined,
        category: category || undefined,
        status: status || undefined,
        page,
      })
      .then((result) => {
        setList(result);
        setError(null);
      })
      .catch((e) => setError(apiErrorMessage(e, "Could not load products")));
  }, [storefront.id, q, category, status, page]);

  useEffect(load, [load]);

  const afterSave = async (product: AdminProduct, created: boolean) => {
    await merchantApi.refreshLiveStore(storefront.id, token);
    setEditing(null);
    setNotice(
      `${product.name} ${created ? "added" : "saved"}. ${product.status === "active" ? "It's live on your store now." : "It's hidden from your store."}`,
    );
    load();
  };

  const toggle = async (product: AdminProduct) => {
    setBusyId(product.id);
    setNotice(null);
    try {
      const next = product.status === "active" ? "inactive" : "active";
      const saved = await merchantApi.updateProduct(storefront.id, product.id, {
        status: next,
      });
      await merchantApi.refreshLiveStore(storefront.id, token);
      setNotice(
        next === "active"
          ? `${saved.name} is live on your store.`
          : `${saved.name} is hidden from your store and the POS.`,
      );
      load();
    } catch (e) {
      setError(apiErrorMessage(e, "Could not update the product"));
    } finally {
      setBusyId(null);
    }
  };

  const currency = storefront.currency;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Products</h1>
          <p className="text-sm text-gray-500">
            The same products your POS sells. Changes show on your store
            straight away.
          </p>
        </div>
        <button
          type="button"
          className={primaryButton}
          onClick={() => setEditing("new")}
          disabled={categories === null}
        >
          Add product
        </button>
      </div>

      {notice ? (
        <p
          className="rounded bg-green-50 p-3 text-sm text-green-800"
          role="status"
        >
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="rounded bg-red-50 p-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      {editing ? (
        <ProductForm
          key={editing === "new" ? "new" : editing.id}
          storefrontId={storefront.id}
          currency={currency}
          product={editing === "new" ? null : editing}
          categories={categories ?? []}
          onCancel={() => setEditing(null)}
          onSaved={afterSave}
        />
      ) : null}

      <div className={card}>
        <div className="mb-4 flex flex-wrap gap-2">
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search by name or SKU"
            className={`${filterInput} w-full max-w-xs`}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label="Category"
            className={filterInput}
            value={category}
            onChange={(e) => {
              setCategory(e.target.value ? Number(e.target.value) : "");
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {(categories ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Visibility"
            className={filterInput}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ProductStatus | "");
              setPage(1);
            }}
          >
            <option value="">Live and hidden</option>
            <option value="active">Live on store</option>
            <option value="inactive">Hidden</option>
          </select>
        </div>

        {!list ? (
          <p className="text-sm text-gray-500">Loading…</p>
        ) : list.products.length === 0 ? (
          <p className="text-sm text-gray-500">
            {q || category || status
              ? "No products match."
              : "No products yet. Add your first one to start selling."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-gray-500">
                <tr>
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Price</th>
                  <th className="py-2 pr-3">Stock</th>
                  <th className="py-2 pr-3">On store</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {list.products.map((p) => (
                  <tr key={p.id} className="border-b last:border-0">
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-3">
                        <span className="h-10 w-10 shrink-0 overflow-hidden rounded bg-gray-100">
                          {p.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.image}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </span>
                        <span>
                          <span className="font-medium">{p.name}</span>
                          {p.type === "variation" ? (
                            <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">
                              {p.variants.length} variants
                            </span>
                          ) : null}
                          {p.sku ? (
                            <span className="block text-xs text-gray-500">
                              SKU {p.sku}
                            </span>
                          ) : null}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 pr-3 text-gray-600">
                      {p.category?.name ?? "—"}
                    </td>
                    <td className="py-2 pr-3">{priceLabel(p, currency)}</td>
                    <td className="py-2 pr-3">{stockLabel(p)}</td>
                    <td className="py-2 pr-3">
                      {p.status === "active" ? (
                        <span className="rounded bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">
                          Live
                        </span>
                      ) : (
                        <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                          Hidden
                        </span>
                      )}
                    </td>
                    <td className="py-2">
                      <div className="flex justify-end gap-2">
                        {p.status === "active" ? (
                          <a
                            className={button}
                            href={storefrontUrl(
                              storefront,
                              `/products/${p.slug}`,
                            )}
                            target="_blank"
                            rel="noreferrer"
                          >
                            View
                          </a>
                        ) : null}
                        <button
                          type="button"
                          className={button}
                          onClick={() => setEditing(p)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className={button}
                          disabled={busyId === p.id}
                          onClick={() => toggle(p)}
                        >
                          {p.status === "active" ? "Hide" : "Show"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {list && list.meta.pages > 1 ? (
          <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
            <span>
              {list.meta.total} products · page {list.meta.page} of{" "}
              {list.meta.pages}
            </span>
            <span className="flex gap-2">
              <button
                type="button"
                className={button}
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className={button}
                disabled={page >= list.meta.pages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function priceLabel(p: AdminProduct, currency: string | null) {
  const { min, max } = p.priceRange;
  if (min === null) return "—";
  if (max !== null && max !== min)
    return `${formatPrice(min, currency)} – ${formatPrice(max, currency)}`;
  return formatPrice(min, currency);
}

function stockLabel(p: AdminProduct) {
  const untracked =
    p.type === "variation" && p.variants.some((v) => v.stock === null);
  if (p.stock === null)
    return <span className="text-gray-500">Not tracked</span>;
  if (untracked)
    return (
      <span>
        {p.stock}{" "}
        <span className="text-xs text-gray-500">+ some not tracked</span>
      </span>
    );
  if (p.stock === 0)
    return <span className="font-medium text-red-600">Sold out</span>;
  return p.stock;
}

interface VariantDraft {
  key: string;
  id?: number;
  type: string;
  value: string;
  sku: string;
  price: string;
  /** Empty = stock not tracked. */
  stock: string;
}

let draftCounter = 0;
function newVariant(type = ""): VariantDraft {
  draftCounter += 1;
  return {
    key: `new${draftCounter}`,
    type,
    value: "",
    sku: "",
    price: "",
    stock: "",
  };
}

const MAX_VARIANTS = 50;
const cell = "w-full rounded border bg-white px-2 py-1.5 text-sm";

/** Editable variant rows: option (e.g. Size), value (e.g. M), price, stock, SKU. */
function VariantsEditor({
  variants,
  onChange,
  currency,
}: {
  variants: VariantDraft[];
  onChange: (next: VariantDraft[]) => void;
  currency: string | null;
}) {
  const set = (key: string, patch: Partial<VariantDraft>) =>
    onChange(variants.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  return (
    <div className="rounded border bg-gray-50 p-3 text-sm md:col-span-2">
      <table className="w-full">
        <thead className="text-left text-xs text-gray-500">
          <tr>
            <th className="pb-1 pr-2 font-medium">Option</th>
            <th className="pb-1 pr-2 font-medium">Value</th>
            <th className="pb-1 pr-2 font-medium">
              Price ({currency || "GBP"})
            </th>
            <th className="pb-1 pr-2 font-medium">Stock</th>
            <th className="pb-1 pr-2 font-medium">SKU</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {variants.map((v, i) => (
            <tr key={v.key}>
              <td className="py-1 pr-2">
                <input
                  className={cell}
                  aria-label={`Variant ${i + 1} option`}
                  placeholder="Size"
                  required
                  maxLength={255}
                  value={v.type}
                  onChange={(e) => set(v.key, { type: e.target.value })}
                />
              </td>
              <td className="py-1 pr-2">
                <input
                  className={cell}
                  aria-label={`Variant ${i + 1} value`}
                  placeholder="M"
                  required
                  maxLength={255}
                  value={v.value}
                  onChange={(e) => set(v.key, { value: e.target.value })}
                />
              </td>
              <td className="py-1 pr-2">
                <input
                  className={cell}
                  aria-label={`Variant ${i + 1} price`}
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  required
                  value={v.price}
                  onChange={(e) => set(v.key, { price: e.target.value })}
                />
              </td>
              <td className="py-1 pr-2">
                <input
                  className={cell}
                  aria-label={`Variant ${i + 1} stock`}
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Not tracked"
                  value={v.stock}
                  onChange={(e) => set(v.key, { stock: e.target.value })}
                />
              </td>
              <td className="py-1 pr-2">
                <input
                  className={cell}
                  aria-label={`Variant ${i + 1} SKU`}
                  maxLength={255}
                  value={v.sku}
                  onChange={(e) => set(v.key, { sku: e.target.value })}
                />
              </td>
              <td className="py-1 text-right">
                <button
                  type="button"
                  className="text-red-600 underline disabled:opacity-40"
                  aria-label={`Remove variant ${i + 1}`}
                  disabled={variants.length <= 1}
                  onClick={() =>
                    onChange(variants.filter((x) => x.key !== v.key))
                  }
                >
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex items-center justify-between">
        <button
          type="button"
          className={button}
          disabled={variants.length >= MAX_VARIANTS}
          onClick={() =>
            onChange([
              ...variants,
              newVariant(variants[variants.length - 1]?.type ?? ""),
            ])
          }
        >
          + Add variant
        </button>
        <span className="text-xs text-gray-500">
          Leave stock empty to sell without counting.
        </span>
      </div>
    </div>
  );
}

function ProductForm({
  storefrontId,
  currency,
  product,
  categories,
  onCancel,
  onSaved,
}: {
  storefrontId: number;
  currency: string | null;
  product: AdminProduct | null;
  categories: AdminCategory[];
  onCancel: () => void;
  onSaved: (product: AdminProduct, created: boolean) => void;
}) {
  const wasVariation = product?.type === "variation";
  const [hasVariants, setHasVariants] = useState(wasVariation);
  const [variants, setVariants] = useState<VariantDraft[]>(() =>
    wasVariation && product
      ? product.variants.map((v) => ({
          key: `v${v.id}`,
          id: v.id,
          type: v.type,
          value: v.value,
          sku: v.sku ?? "",
          price: v.price === null ? "" : String(v.price),
          stock: v.stock === null ? "" : String(v.stock),
        }))
      : [newVariant("Size"), newVariant("Size")],
  );
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(
    product?.price !== null && product?.price !== undefined
      ? String(product.price)
      : "",
  );
  const [categoryId, setCategoryId] = useState<number | "">(
    product?.category?.id ?? categories[0]?.id ?? "",
  );
  const [trackStock, setTrackStock] = useState(
    product ? product.stock !== null : true,
  );
  const [stock, setStock] = useState(
    product?.stock !== null && product?.stock !== undefined
      ? String(product.stock)
      : "0",
  );
  const [sku, setSku] = useState(product?.sku ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [live, setLive] = useState(
    product ? product.status === "active" : true,
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    setError(null);
    try {
      const room = MAX_IMAGES - images.length;
      const urls: string[] = [];
      for (const file of Array.from(files).slice(0, room))
        urls.push(await uploadFile(file));
      setImages((current) => [...current, ...urls].slice(0, MAX_IMAGES));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!categoryId) {
      setError("Choose a category, or add one on the Categories tab first.");
      return;
    }
    const input: AdminProductInput = {
      name: name.trim(),
      categoryId: Number(categoryId),
      sku: sku.trim() || null,
      description: description.trim() || null,
      images,
      status: live ? "active" : "inactive",
    };
    if (hasVariants) {
      input.variants = variants.map((v) => ({
        ...(v.id ? { id: v.id } : {}),
        type: v.type.trim(),
        value: v.value.trim(),
        sku: v.sku.trim() || null,
        price: Number(v.price),
        stock: v.stock.trim() === "" ? null : Number(v.stock),
      }));
    } else {
      input.price = Number(price);
      input.stock = trackStock ? Number(stock) : null;
    }
    setSaving(true);
    try {
      const saved = product
        ? await merchantApi.updateProduct(storefrontId, product.id, input)
        : await merchantApi.createProduct(storefrontId, input);
      onSaved(saved, !product);
    } catch (e) {
      setError(apiErrorMessage(e, "Could not save the product"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className={`${card} space-y-4`}
      onSubmit={submit}
      aria-label={product ? `Edit ${product.name}` : "New product"}
    >
      <h2 className="font-semibold">
        {product ? `Edit ${product.name}` : "New product"}
      </h2>
      {error ? (
        <p className="rounded bg-red-50 p-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Name</span>
          <input
            ref={nameRef}
            className={fieldInput}
            required
            maxLength={255}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Category</span>
          {categories.length ? (
            <select
              className={fieldInput}
              required
              value={categoryId}
              onChange={(e) =>
                setCategoryId(e.target.value ? Number(e.target.value) : "")
              }
            >
              <option value="">Choose a category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="block text-gray-500">
              No categories yet.{" "}
              <Link
                className="text-blue-600 underline"
                href={`/builder/${storefrontId}/categories`}
              >
                Add one first
              </Link>
            </span>
          )}
        </label>

        <div className="text-sm md:col-span-2">
          <label className="flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={hasVariants}
              disabled={wasVariation}
              onChange={(e) => setHasVariants(e.target.checked)}
            />
            This product has variants, like sizes or colours
          </label>
          {wasVariation ? (
            <p className="mt-1 text-gray-500">
              Each variant has its own price and stock.
            </p>
          ) : null}
        </div>

        {hasVariants ? (
          <VariantsEditor
            variants={variants}
            onChange={setVariants}
            currency={currency}
          />
        ) : (
          <>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">
                Price ({currency || "GBP"})
              </span>
              <input
                className={fieldInput}
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </label>
            <div className="text-sm">
              <label className="mb-1 flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={trackStock}
                  onChange={(e) => setTrackStock(e.target.checked)}
                />
                Track stock
              </label>
              {trackStock ? (
                <input
                  className={fieldInput}
                  aria-label="Stock"
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                />
              ) : (
                <p className="text-gray-500">Shoppers can always buy it.</p>
              )}
            </div>
          </>
        )}

        <label className="block text-sm">
          <span className="mb-1 block font-medium">SKU (optional)</span>
          <input
            className={fieldInput}
            maxLength={255}
            value={sku}
            onChange={(e) => setSku(e.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={live}
            onChange={(e) => setLive(e.target.checked)}
          />
          Show on my store
        </label>

        <label className="block text-sm md:col-span-2">
          <span className="mb-1 block font-medium">Description</span>
          <textarea
            className={fieldInput}
            rows={4}
            maxLength={10000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
      </div>

      <div className="text-sm">
        <p className="mb-2 font-medium">Images</p>
        <div className="flex flex-wrap gap-3">
          {images.map((url, i) => (
            <div key={url} className="w-24 text-center">
              <div className="relative h-24 w-24 overflow-hidden rounded border bg-gray-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`Image ${i + 1}`}
                  className="h-full w-full object-cover"
                />
                {i === 0 ? (
                  <span className="absolute left-1 top-1 rounded bg-gray-900 px-1 text-[10px] text-white">
                    Main
                  </span>
                ) : null}
              </div>
              <div className="mt-1 flex justify-center gap-1 text-xs">
                {i > 0 ? (
                  <button
                    type="button"
                    className="text-blue-600 underline"
                    onClick={() =>
                      setImages([url, ...images.filter((x) => x !== url)])
                    }
                  >
                    Make main
                  </button>
                ) : null}
                <button
                  type="button"
                  className="text-red-600 underline"
                  onClick={() => setImages(images.filter((x) => x !== url))}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
          {images.length < MAX_IMAGES ? (
            <button
              type="button"
              className="flex h-24 w-24 items-center justify-center rounded border border-dashed text-xs text-gray-600 hover:bg-gray-50"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? "Uploading…" : "+ Add images"}
            </button>
          ) : null}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          hidden
          onChange={(e) => upload(e.target.files)}
        />
      </div>

      <div className="flex gap-2">
        <button
          type="submit"
          className={primaryButton}
          disabled={saving || uploading}
        >
          {saving ? "Saving…" : product ? "Save product" : "Add product"}
        </button>
        <button type="button" className={button} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
