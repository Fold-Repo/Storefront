"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { apiErrorMessage, merchantApi } from "../merchantApi";
import type { StorefrontSummary } from "../types";
import { useAuth } from "@/contexts/AuthContext";

type Tab = "templates" | "products" | "categories" | "orders" | "messages" | "checkout";

/**
 * Frame for a storefront's merchant pages (products, categories, orders, messages, checkout settings): sign-in
 * check, loads the storefront, tabs. Always light, like the rest of the builder.
 */
export function AdminShell({
  storefrontId,
  tab,
  children,
}: {
  storefrontId: number;
  tab: Tab;
  children: (storefront: StorefrontSummary, update: (s: StorefrontSummary) => void) => ReactNode;
}) {
  const { isAuthenticated, loading } = useAuth();
  const [storefront, setStorefront] = useState<StorefrontSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    merchantApi
      .getStorefront(storefrontId)
      .then(s => (s ? setStorefront(s) : setError("Storefront not found")))
      .catch(e => setError(apiErrorMessage(e, "Could not load the storefront")));
  }, [isAuthenticated, storefrontId]);

  if (loading) return null;
  if (!isAuthenticated) {
    return (
      <main className="mx-auto max-w-xl p-10">
        <Link href={`/signin?callbackUrl=/builder/${storefrontId}/${tab}`} className="text-blue-600 underline">
          Sign in to manage your store
        </Link>
      </main>
    );
  }

  const tabs: { id: Tab | "editor"; label: string; href: string }[] = [
    { id: "editor", label: "Pages", href: `/builder/${storefrontId}?path=/` },
    { id: "templates", label: "Templates", href: `/builder/${storefrontId}/templates` },
    { id: "products", label: "Products", href: `/builder/${storefrontId}/products` },
    { id: "categories", label: "Categories", href: `/builder/${storefrontId}/categories` },
    { id: "orders", label: "Orders", href: `/builder/${storefrontId}/orders` },
    { id: "messages", label: "Messages", href: `/builder/${storefrontId}/messages` },
    { id: "checkout", label: "Checkout settings", href: `/builder/${storefrontId}/checkout` },
  ];

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 [color-scheme:light]">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
          <Link href="/builder" className="text-sm text-gray-500 hover:text-gray-900">
            ← All stores
          </Link>
          <p className="font-semibold">{storefront?.name ?? "…"}</p>
          <nav className="flex gap-1" aria-label="Store sections">
            {tabs.map(t => (
              <Link
                key={t.id}
                href={t.href}
                aria-current={t.id === tab ? "page" : undefined}
                className={`rounded px-3 py-1.5 text-sm ${t.id === tab ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100"}`}
              >
                {t.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        {error ? <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        {storefront ? children(storefront, setStorefront) : !error ? <p className="text-sm text-gray-500">Loading…</p> : null}
      </main>
    </div>
  );
}

export const card = "rounded-lg border bg-white p-5";
export const button = "whitespace-nowrap rounded border bg-white px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-50";
export const primaryButton =
  "whitespace-nowrap rounded bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50";
export const fieldInput = "w-full rounded border bg-white px-3 py-2 text-sm";
