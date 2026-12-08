"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { loadLegacySites } from "@/builder/admin/LegacySitePanel";
import type { LegacySite } from "@/builder/migrate/legacy";
import { apiErrorMessage, merchantApi } from "@/builder/merchantApi";
import type { StorefrontSummary } from "@/builder/types";
import { useAuth } from "@/contexts/AuthContext";
import { BUSINESS_CURRENCIES, businessCurrencyOf } from "@/lib/currency";

export default function BuilderHome() {
  const { isAuthenticated, user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [legacySites, setLegacySites] = useState<LegacySite[]>([]);
  const [moving, setMoving] = useState<string | null>(null);
  const [storefronts, setStorefronts] = useState<StorefrontSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [handle, setHandle] = useState("");
  const businessCurrency = businessCurrencyOf(user);
  // New stores trade in the currency the merchant chose at sign-up unless they pick another.
  const [chosenCurrency, setCurrency] = useState<string | null>(null);
  const currency = chosenCurrency || businessCurrency || "GBP";
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    merchantApi
      .listStorefronts()
      .then(setStorefronts)
      .catch(e => setError(apiErrorMessage(e, "Could not load storefronts")));
  }, [isAuthenticated]);

  // Sites from the old builder that have no v2 store yet.
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    loadLegacySites(user).then(setLegacySites, () => setLegacySites([]));
  }, [isAuthenticated, user]);

  /** Creates a v2 store on the old site's address, then opens Templates to bring the site over. */
  async function moveLegacy(site: LegacySite) {
    setMoving(site.subdomain);
    setError(null);
    try {
      const created = await merchantApi.createStorefront({ handle: site.subdomain, name: site.companyName || undefined, currency });
      router.push(`/builder/${created.id}/templates?legacy=${encodeURIComponent(site.subdomain)}`);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not move this site"));
      setMoving(null);
    }
  }

  const unmoved = legacySites.filter(site => !storefronts?.some(s => s.handle === site.subdomain));

  async function create(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const created = await merchantApi.createStorefront({ handle, currency });
      setStorefronts(list => [...(list ?? []), created]);
      setHandle("");
    } catch (err) {
      setError(apiErrorMessage(err, "Could not create storefront"));
    } finally {
      setCreating(false);
    }
  }

  if (authLoading) return null;
  if (!isAuthenticated) {
    return (
      <main className="mx-auto max-w-xl p-10">
        <Link href="/signin?callbackUrl=/builder" className="text-blue-600 underline">
          Sign in to build your store
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl p-6 md:p-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Store builder</h1>
          <p className="text-sm text-gray-500">Preview of the new drag-and-drop builder (v2).</p>
        </div>
        <Link href="/dashboard" className="text-sm text-gray-600 underline">
          Dashboard
        </Link>
      </div>

      {error ? <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

      <section className="mb-10 space-y-3">
        {storefronts === null ? (
          <p className="text-sm text-gray-500">Loading…</p>
        ) : storefronts.length === 0 ? (
          <p className="text-sm text-gray-500">You have no storefronts yet. Create one below.</p>
        ) : (
          storefronts.map(s => (
            <div key={s.id} className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <p className="font-semibold">{s.name}</p>
                <p className="text-xs text-gray-500">
                  {s.handle}
                  {s.customDomain ? ` · ${s.customDomain}` : ""} · {s.currency ?? "no currency"} · {s.status}
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Link href={`/builder/${s.id}/templates`} className="rounded border px-3 py-2 text-sm hover:bg-gray-50">
                  Templates
                </Link>
                <Link href={`/builder/${s.id}/products`} className="rounded border px-3 py-2 text-sm hover:bg-gray-50">
                  Products
                </Link>
                <Link href={`/builder/${s.id}/orders`} className="rounded border px-3 py-2 text-sm hover:bg-gray-50">
                  Orders
                </Link>
                <Link href={`/builder/${s.id}/checkout`} className="rounded border px-3 py-2 text-sm hover:bg-gray-50">
                  Checkout settings
                </Link>
                <Link
                  href={`/builder/${s.id}?path=/`}
                  className="rounded bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Edit home page
                </Link>
              </div>
            </div>
          ))
        )}
      </section>

      {storefronts && unmoved.length ? (
        <section className="mb-10 space-y-3" aria-labelledby="legacy-sites-heading">
          <h2 id="legacy-sites-heading" className="font-semibold">
            Sites from the old builder
          </h2>
          <p className="text-sm text-gray-600">
            Move a site to the new builder to rebuild it with drag-and-drop sections. It keeps its address, and the old site stays live
            until you publish the new home page. The new store uses the currency chosen below.
          </p>
          {unmoved.map(site => (
            <div key={site.subdomain} className="flex items-center justify-between rounded-lg border border-dashed p-4">
              <div>
                <p className="font-semibold">{site.companyName || site.subdomain}</p>
                <p className="text-xs text-gray-500">{site.subdomain}</p>
              </div>
              <button
                type="button"
                onClick={() => moveLegacy(site)}
                disabled={moving !== null}
                className="rounded bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {moving === site.subdomain ? "Moving…" : "Move to the new builder"}
              </button>
            </div>
          ))}
        </section>
      ) : null}

      <form onSubmit={create} className="space-y-4 rounded-lg border p-5">
        <h2 className="font-semibold">Create a storefront</h2>
        <label className="block text-sm">
          <span className="mb-1 block text-gray-600">Store address (subdomain)</span>
          <input
            value={handle}
            onChange={e => setHandle(e.target.value.toLowerCase())}
            placeholder="my-shop"
            required
            pattern="[a-z0-9][a-z0-9-]{1,61}[a-z0-9]"
            className="w-full rounded border px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-gray-600">Currency</span>
          <select value={currency} onChange={e => setCurrency(e.target.value)} className="w-full rounded border px-3 py-2">
            {BUSINESS_CURRENCIES.map(c => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={creating}
          className="rounded bg-gray-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {creating ? "Creating…" : "Create storefront"}
        </button>
      </form>
    </main>
  );
}
