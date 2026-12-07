"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiErrorMessage, merchantApi } from "../merchantApi";
import { storefrontUrl } from "../storefrontUrl";
import type { AdminCategory, StorefrontSummary } from "../types";
import { uploadFile } from "@/services/auth";
import { useAuth } from "@/contexts/AuthContext";
import { button, card, fieldInput, primaryButton } from "./AdminShell";

/** Categories shared with the POS; the store shows them as shop filters and category pages. */
export function CategoriesAdmin({ storefront }: { storefront: StorefrontSummary }) {
  const { token } = useAuth();
  const [categories, setCategories] = useState<AdminCategory[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  const load = () =>
    merchantApi
      .listCategories(storefront.id)
      .then(setCategories)
      .catch(e => setError(apiErrorMessage(e, "Could not load categories")));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storefront.id]);

  const saved = async (text: string) => {
    await merchantApi.refreshLiveStore(storefront.id, token);
    setEditingId(null);
    setError(null);
    setNotice(text);
    await load();
  };

  const remove = async (category: AdminCategory) => {
    if (!window.confirm(`Delete the category "${category.name}"?`)) return;
    setNotice(null);
    try {
      await merchantApi.deleteCategory(storefront.id, category.id);
      await saved(`${category.name} deleted.`);
    } catch (e) {
      setError(apiErrorMessage(e, "Could not delete the category"));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Categories</h1>
        <p className="text-sm text-gray-500">Shared with your POS. Shoppers filter by these on your shop page.</p>
      </div>

      {notice ? <p className="rounded bg-green-50 p-3 text-sm text-green-800" role="status">{notice}</p> : null}
      {error ? <p className="rounded bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p> : null}

      <CategoryForm storefrontId={storefront.id} onSaved={c => saved(`${c.name} added.`)} onError={setError} />

      <div className={card}>
        {!categories ? (
          <p className="text-sm text-gray-500">Loading…</p>
        ) : categories.length === 0 ? (
          <p className="text-sm text-gray-500">No categories yet.</p>
        ) : (
          <ul className="divide-y">
            {categories.map(c =>
              editingId === c.id ? (
                <li key={c.id} className="py-3">
                  <CategoryForm
                    storefrontId={storefront.id}
                    category={c}
                    onSaved={next => saved(`${next.name} saved.`)}
                    onError={setError}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              ) : (
                <li key={c.id} className="flex items-center gap-3 py-3">
                  <span className="h-10 w-10 shrink-0 overflow-hidden rounded bg-gray-100">
                    {c.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.image} alt="" className="h-full w-full object-cover" />
                    ) : null}
                  </span>
                  <span className="flex-1">
                    <span className="font-medium">{c.name}</span>
                    <span className="block text-xs text-gray-500">
                      {c.productCount} product{c.productCount === 1 ? "" : "s"}
                    </span>
                  </span>
                  <a className={button} href={storefrontUrl(storefront, `/products?category=${c.slug}`)} target="_blank" rel="noreferrer">
                    View
                  </a>
                  <button type="button" className={button} onClick={() => setEditingId(c.id)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className={button}
                    onClick={() => remove(c)}
                    disabled={c.productCount > 0}
                    title={c.productCount > 0 ? "Move its products to another category first" : undefined}
                  >
                    Delete
                  </button>
                </li>
              ),
            )}
          </ul>
        )}
      </div>
    </div>
  );
}

function CategoryForm({
  storefrontId,
  category,
  onSaved,
  onError,
  onCancel,
}: {
  storefrontId: number;
  category?: AdminCategory;
  onSaved: (category: AdminCategory) => void;
  onError: (message: string) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [image, setImage] = useState<string | null>(category?.image ?? null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      setImage(await uploadFile(file));
    } catch (e) {
      onError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const input = { name: name.trim(), image };
      const result = category
        ? await merchantApi.updateCategory(storefrontId, category.id, input)
        : await merchantApi.createCategory(storefrontId, input);
      if (!category) {
        setName("");
        setImage(null);
      }
      onSaved(result);
    } catch (e) {
      onError(apiErrorMessage(e, "Could not save the category"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className={category ? "flex flex-wrap items-end gap-3" : `${card} flex flex-wrap items-end gap-3`}
      onSubmit={submit}
      aria-label={category ? `Edit ${category.name}` : "New category"}
    >
      <label className="block min-w-[200px] flex-1 text-sm">
        <span className="mb-1 block font-medium">{category ? "Name" : "New category"}</span>
        <input className={fieldInput} required maxLength={255} placeholder="e.g. Shoes" value={name} onChange={e => setName(e.target.value)} />
      </label>
      <div className="flex items-center gap-2 text-sm">
        {image ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="Category image" className="h-9 w-9 rounded object-cover" />
            <button type="button" className="text-red-600 underline" onClick={() => setImage(null)}>
              Remove image
            </button>
          </>
        ) : (
          <button type="button" className={button} disabled={busy} onClick={() => fileRef.current?.click()}>
            Add image
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={e => upload(e.target.files?.[0])} />
      </div>
      <button type="submit" className={primaryButton} disabled={busy}>
        {category ? "Save" : "Add category"}
      </button>
      {onCancel ? (
        <button type="button" className={button} onClick={onCancel}>
          Cancel
        </button>
      ) : null}
    </form>
  );
}
