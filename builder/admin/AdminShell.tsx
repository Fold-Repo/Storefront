"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowTopRightOnSquareIcon, PencilSquareIcon } from "@heroicons/react/20/solid";
import { apiErrorMessage, merchantApi } from "../merchantApi";
import { storefrontUrl } from "../storefrontUrl";
import type { StorefrontSummary } from "../types";
import { useAuth } from "@/contexts/AuthContext";
import "./admin.css";
import { DashboardChrome } from "@/components/dashboard/DashboardChrome";
import { Badge, PageHeader, RouteTabs, btnClass, inputClass } from "@/components/dashboard/ui";

type Tab = "templates" | "products" | "categories" | "orders" | "messages" | "checkout" | "domain";

/**
 * Frame for a storefront's merchant pages (design, products, categories, orders, messages, checkout settings, domain):
 * the admin sidebar and top bar from the Stitch design, sign-in check, the store header and section tabs.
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

  const base = `/builder/${storefrontId}`;
  const tabs = [
    { href: `${base}/templates`, label: "Design" },
    { href: `${base}/products`, label: "Products" },
    { href: `${base}/categories`, label: "Categories" },
    { href: `${base}/orders`, label: "Orders" },
    { href: `${base}/messages`, label: "Messages" },
    { href: `${base}/checkout`, label: "Checkout" },
    { href: `${base}/domain`, label: "Domain" },
  ];

  return (
    <DashboardChrome>
      <PageHeader
        back={{ href: "/builder", label: "All stores" }}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {storefront?.name ?? "…"}
            {storefront ? (
              <Badge tone={storefront.status === "active" ? "green" : "neutral"} dot>
                {storefront.status === "active" ? "Live" : "Offline"}
              </Badge>
            ) : null}
          </span>
        }
        description={storefront ? <span className="font-mono text-[13px]">{storefront.customDomain || storefront.handle}</span> : null}
        actions={
          storefront ? (
            <>
              <a href={storefrontUrl(storefront, "/")} target="_blank" rel="noreferrer" className={btnClass("secondary")}>
                <ArrowTopRightOnSquareIcon className="h-4 w-4" aria-hidden />
                View store
              </a>
              <Link href={`${base}?path=/`} className={btnClass("primary")}>
                <PencilSquareIcon className="h-4 w-4" aria-hidden />
                Edit pages
              </Link>
            </>
          ) : null
        }
      />
      <RouteTabs tabs={tabs} />
      {error ? <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {storefront ? (
        <div className="builder-admin">{children(storefront, setStorefront)}</div>
      ) : !error ? (
        <p className="text-sm text-zinc-500">Loading…</p>
      ) : null}
    </DashboardChrome>
  );
}

/* Shared styles for the builder's admin pages, from the Stitch design system. */
export const card = "rounded-xl border border-zinc-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]";
export const button = btnClass("secondary", "px-3 py-1.5");
export const primaryButton = btnClass("primary");
export const fieldInput = inputClass.replace("h-10 ", "min-h-10 py-2 ");
