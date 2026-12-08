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
import { ArrowTopRightOnSquareIcon, BuildingStorefrontIcon, PencilSquareIcon } from "@heroicons/react/20/solid";
import { DashboardChrome } from "@/components/dashboard/DashboardChrome";
import { Badge, Card, CardBody, CardHeader, EmptyState, Field, PageHeader, btnClass, inputClass } from "@/components/dashboard/ui";
import { storefrontUrl } from "@/builder/storefrontUrl";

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
    <DashboardChrome>
      <PageHeader title="Store builder" description="Design your online stores with drag-and-drop sections, templates or AI." />

      {error ? <p className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Your stores" description={storefronts ? `${storefronts.length} ${storefronts.length === 1 ? "store" : "stores"}` : undefined} />
            {storefronts === null ? (
              <div className="space-y-3 p-5">
                {[0, 1].map(i => (
                  <div key={i} className="h-16 animate-pulse rounded-lg bg-zinc-100" />
                ))}
              </div>
            ) : storefronts.length === 0 ? (
              <EmptyState icon={BuildingStorefrontIcon} title="No stores yet" description="Create your first store to start designing it." />
            ) : (
              <ul className="divide-y divide-zinc-100">
                {storefronts.map(s => (
                  <li key={s.id} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-sm font-semibold text-blue-700">
                        {initials(s.name || s.handle)}
                      </span>
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-medium text-zinc-900">
                          {s.name}
                          <Badge tone={s.status === "active" ? "green" : "neutral"} dot>
                            {s.status === "active" ? "Live" : "Offline"}
                          </Badge>
                        </p>
                        <p className="truncate font-mono text-[13px] text-zinc-500">
                          {s.customDomain || s.handle}
                          {s.currency ? ` · ${s.currency}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 sm:justify-end">
                      <a href={storefrontUrl(s, "/")} target="_blank" rel="noreferrer" className={btnClass("ghost", "px-2.5")} aria-label={`View ${s.name}`}>
                        <ArrowTopRightOnSquareIcon className="h-4 w-4" aria-hidden />
                      </a>
                      <Link href={`/builder/${s.id}/templates`} className={btnClass("secondary")}>
                        Manage
                      </Link>
                      <Link href={`/builder/${s.id}?path=/`} className={btnClass("primary")}>
                        <PencilSquareIcon className="h-4 w-4" aria-hidden />
                        Edit pages
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {storefronts && unmoved.length ? (
            <Card>
              <CardHeader
                title="Sites from the old builder"
                description="Move a site to rebuild it with drag-and-drop sections. It keeps its address, and the old site stays live until you publish the new home page."
              />
              <ul className="divide-y divide-zinc-100">
                {unmoved.map(site => (
                  <li key={site.subdomain} className="flex items-center justify-between gap-4 px-5 py-4">
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-900">{site.companyName || site.subdomain}</p>
                      <p className="truncate font-mono text-[13px] text-zinc-500">{site.subdomain}</p>
                    </div>
                    <button type="button" onClick={() => moveLegacy(site)} disabled={moving !== null} className={btnClass("secondary")}>
                      {moving === site.subdomain ? "Moving…" : "Move to the new builder"}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        <Card className="h-fit">
          <CardHeader title="Create a store" description="You can change the name, theme and pages later." />
          <CardBody>
            <form onSubmit={create} className="space-y-4">
              <Field label="Store address (subdomain)">
                <input
                  value={handle}
                  onChange={e => setHandle(e.target.value.toLowerCase())}
                  placeholder="my-shop"
                  required
                  pattern="[a-z0-9][a-z0-9-]{1,61}[a-z0-9]"
                  className={inputClass}
                />
              </Field>
              <Field label="Currency">
                <select value={currency} onChange={e => setCurrency(e.target.value)} className={inputClass}>
                  {BUSINESS_CURRENCIES.map(c => (
                    <option key={c.code} value={c.code}>
                      {c.label} ({c.symbol})
                    </option>
                  ))}
                </select>
              </Field>
              <button type="submit" disabled={creating} className={btnClass("primary", "w-full")}>
                {creating ? "Creating…" : "Create store"}
              </button>
            </form>
          </CardBody>
        </Card>
      </div>
    </DashboardChrome>
  );
}

function initials(name: string): string {
  return (
    name
      .split(/[\s-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(w => w[0]!.toUpperCase())
      .join("") || "S"
  );
}
