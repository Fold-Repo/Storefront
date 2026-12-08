"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type { StorefrontSummary } from "../types";
import { buildTemplate, type BuiltTemplate } from "../templates/apply";
import type { NicheId, StoreTemplate, TemplateContext } from "../templates/types";
import { convertLegacySite, legacyBrief, legacyNiche, type LegacySite } from "../migrate/legacy";
import { button, fieldInput, primaryButton } from "./AdminShell";

const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");

/** Loads the merchant's sites from the old (Firebase) builder. Firebase is only loaded when this runs. */
export async function loadLegacySites(user: unknown): Promise<LegacySite[]> {
  const { loadAllUserSites } = await import("@/services/firebase");
  const sites = await loadAllUserSites(user);
  return sites.filter(s => s.subdomain && s.pages && Object.keys(s.pages).length) as unknown as LegacySite[];
}

export interface LegacyConversionResult {
  template: StoreTemplate;
  built: BuiltTemplate;
}

/**
 * "Bring over your current site": converts a legacy site into v2 drafts, or
 * starts an AI redesign from what the old site says. Hidden when the merchant
 * has no old sites.
 */
export function LegacySitePanel({
  storefront,
  context,
  onConverted,
  onRedesign,
}: {
  storefront: StorefrontSummary;
  context: TemplateContext;
  onConverted: (result: LegacyConversionResult) => void;
  onRedesign: (prefill: { description: string; niche: NicheId }) => void;
}) {
  const { user } = useAuth();
  const [sites, setSites] = useState<LegacySite[] | null>(null);
  const [subdomain, setSubdomain] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    loadLegacySites(user)
      .then(list => {
        if (cancelled) return;
        const wanted = new URLSearchParams(window.location.search).get("legacy");
        const pick = list.find(s => s.subdomain === wanted) ?? list.find(s => s.subdomain === storefront.handle) ?? list[0];
        setSites(list);
        setSubdomain(pick?.subdomain ?? "");
      })
      .catch(() => !cancelled && setSites([]));
    return () => {
      cancelled = true;
    };
  }, [user, storefront.handle]);

  const site = sites?.find(s => s.subdomain === subdomain);
  if (!sites?.length || !site) return null;

  function convert() {
    if (!site) return;
    setError(null);
    try {
      const conversion = convertLegacySite(site, parse, context.categories);
      if (!conversion.pages.length) {
        setError("We couldn't find any content to bring over from this site. Try a template or an AI design instead.");
        return;
      }
      const identity = Object.fromEntries(conversion.template.categorySlots.map(s => [s.id, s.id]));
      const built = buildTemplate(conversion.template, context, identity);
      const notMoved = conversion.skipped.filter(s => s.reason !== "empty page" && s.reason !== "built into the new store");
      const tagline = [
        `Rebuilt from ${site.companyName || site.subdomain} with the new sections. Check the wording and images before you publish.`,
        "Shop, product, cart, checkout and account pages are built into the new store, so they aren't copied.",
        notMoved.length ? `Also not brought over: ${notMoved.map(s => `${s.from} (${s.reason})`).join(", ")}.` : "",
        "Customer reviews were not copied: add real ones in the editor.",
      ]
        .filter(Boolean)
        .join(" ");
      onConverted({ template: { ...conversion.template, name: `${site.companyName || site.subdomain}, rebuilt`, tagline }, built });
    } catch {
      setError("Something went wrong reading this site. Try a template or an AI design instead.");
    }
  }

  return (
    <section className="rounded-lg border border-blue-200 bg-blue-50 p-5" aria-labelledby="legacy-heading">
      <h2 id="legacy-heading" className="text-lg font-semibold">
        Bring over your current site
      </h2>
      <p className="mt-1 text-sm text-gray-700">
        You have a site from the old builder. We can rebuild its pages with the new sections, or design a fresh store from what it says.
        Either way you get drafts to check first. Your old site stays live until you publish the new home page, and nothing is deleted.
      </p>
      {sites.length > 1 ? (
        <label className="mt-3 block max-w-sm text-sm">
          <span className="mb-1 block text-gray-600">Site</span>
          <select className={fieldInput} value={subdomain} onChange={e => setSubdomain(e.target.value)}>
            {sites.map(s => (
              <option key={s.subdomain} value={s.subdomain}>
                {s.companyName || s.subdomain} ({s.subdomain})
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className="mt-3 text-sm">
          <strong>{site.companyName || site.subdomain}</strong> <span className="text-gray-600">({site.subdomain})</span>
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={primaryButton} onClick={convert}>
          Convert my current site
        </button>
        <button
          type="button"
          className={button}
          onClick={() => onRedesign({ description: legacyBrief(site, parse), niche: legacyNiche(site) })}
        >
          Redesign it with AI
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </section>
  );
}
