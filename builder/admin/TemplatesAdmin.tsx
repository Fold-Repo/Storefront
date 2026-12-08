"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "../editor/Dialog";
import { apiErrorMessage, merchantApi } from "../merchantApi";
import { THEME_PRESETS } from "../theme";
import type { AdminCategory, AiCredits, BuilderPageRecord, CatalogProduct, StorefrontSummary } from "../types";
import { buildTemplate, suggestMapping, type BuiltTemplate } from "../templates/apply";
import { TEMPLATES } from "../templates/library";
import { saveBuiltTemplate } from "../templates/saveToStore";
import { fromStoredTemplate, type GalleryTemplate } from "../templates/stored";
import { templateFromStore } from "../templates/fromStore";
import { TemplatePreview } from "../templates/TemplatePreview";
import { NICHES, type CategoryMapping, type NicheId, type StoreTemplate, type TemplateContext } from "../templates/types";
import { toCatalogProduct } from "../templates/preview";
import { button, card, fieldInput, primaryButton } from "./AdminShell";
import { useAuth } from "@/contexts/AuthContext";
import { AI_PAGES, STYLES, type StoreBrief, type StyleId } from "../ai/generator";
import { LegacySitePanel, type LegacyConversionResult } from "./LegacySitePanel";

interface StoreData {
  categories: AdminCategory[];
  products: CatalogProduct[];
  pages: BuilderPageRecord[];
}

const PAGE_LABELS: Record<string, string> = {
  "/": "Home",
  "/about": "About",
  "/faq": "Help & FAQ",
  "/contact": "Contact",
  "/reviews": "Reviews",
  "/shipping": "Delivery",
  "/returns": "Returns",
  "/privacy": "Privacy",
  "/terms": "Terms",
};
const pageLabel = (path: string) => PAGE_LABELS[path] ?? path;

/** Store templates by niche: preview with the merchant's own products, map categories, apply as drafts. */
export function TemplatesAdmin({ storefront, onStorefrontChange }: { storefront: StorefrontSummary; onStorefrontChange: (s: StorefrontSummary) => void }) {
  const [data, setData] = useState<StoreData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [niche, setNiche] = useState<NicheId | "all">("all");
  const [selected, setSelected] = useState<StoreTemplate | null>(null);
  const [aiDesign, setAiDesign] = useState<{ built: BuiltTemplate; key: number } | null>(null);
  const [regenerate, setRegenerate] = useState(0);
  const [legacy, setLegacy] = useState<(LegacyConversionResult & { key: number }) | null>(null);
  const [prefill, setPrefill] = useState<{ description: string; niche: NicheId; key: number } | null>(null);
  const [stored, setStored] = useState<GalleryTemplate[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const { user } = useAuth();
  const isPlatformAdmin = ["admin", "superadmin"].includes(String(user?.role?.name ?? "").toLowerCase());

  const loadStored = () =>
    merchantApi
      .listTemplates()
      .then(rows => setStored(rows.map(fromStoredTemplate).filter((t): t is GalleryTemplate => t !== null)))
      // Templates in code still work if the saved ones can't be loaded.
      .catch(() => setStored([]));

  useEffect(() => {
    loadStored();
  }, []);

  const removeStored = async (template: GalleryTemplate) => {
    if (!template.stored || !window.confirm(`Delete the template "${template.name}"? Stores that already used it keep their pages.`)) return;
    try {
      await merchantApi.deleteTemplate(template.stored.id);
      setNotice(`${template.name} deleted.`);
      await loadStored();
    } catch (e) {
      setError(apiErrorMessage(e, "Could not delete the template"));
    }
  };

  useEffect(() => {
    Promise.all([
      merchantApi.listCategories(storefront.id),
      merchantApi.listProducts(storefront.id, { status: "active" }),
      merchantApi.listPages(storefront.id),
    ])
      .then(([categories, { products }, pages]) =>
        setData({ categories, products: products.map(p => toCatalogProduct(p, storefront.currency, categories)), pages }),
      )
      .catch(e => setError(apiErrorMessage(e, "Could not load your store")));
  }, [storefront.id, storefront.currency]);

  const context: TemplateContext | null = useMemo(
    () =>
      data && {
        storeName: storefront.name,
        categories: data.categories.map(c => ({ slug: c.slug, name: c.name, image: c.image, productCount: c.productCount })),
        productImages: data.products.map(p => p.image).filter((url): url is string => Boolean(url)),
      },
    [data, storefront.name],
  );

  // The merchant's own templates first, then shared ones from the database, then the built-in ones.
  const gallery: GalleryTemplate[] = [
    ...stored.filter(t => t.stored?.mine),
    ...stored.filter(t => !t.stored?.mine),
    ...TEMPLATES,
  ];
  const shown = gallery.filter(t => niche === "all" || t.niche === niche);

  if (error) return <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>;
  if (!data || !context) return <p className="text-sm text-gray-500">Loading templates…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Templates</h1>
        <p className="mt-1 text-sm text-gray-600">
          Start from a ready-made design. Previews use your own products and categories. Applying a template saves drafts only: your
          live store doesn&apos;t change until you publish.
        </p>
      </div>

      <LegacySitePanel
        storefront={storefront}
        context={context}
        onConverted={result => setLegacy({ ...result, key: Date.now() })}
        onRedesign={p => setPrefill({ ...p, key: Date.now() })}
      />

      <AiDesignForm
        storefront={storefront}
        regenerate={regenerate}
        prefill={prefill}
        onDesigned={built => setAiDesign({ built, key: Date.now() })}
      />

      {notice ? <p className="rounded bg-green-50 p-3 text-sm text-green-800" role="status">{notice}</p> : null}

      <h2 className="text-lg font-semibold">Or start from a template</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by type of store">
        {[{ id: "all" as const, label: "All" }, ...NICHES].map(n => (
          <button
            key={n.id}
            type="button"
            aria-pressed={niche === n.id}
            onClick={() => setNiche(n.id)}
            className={`rounded-full border px-3 py-1 text-sm ${niche === n.id ? "border-blue-200 bg-blue-50 font-medium text-blue-700" : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"}`}
          >
            {n.label}
          </button>
        ))}
      </div>

      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map(template => {
          let built: BuiltTemplate;
          try {
            built = buildTemplate(template, context);
          } catch {
            return null; // a saved template too broken to preview
          }
          return (
            <li key={template.id} className="overflow-hidden rounded-lg border bg-white">
              {/* Mouse shortcut only: the thumbnail holds links, so it can't be a button; the button below is the accessible control. */}
              <div onClick={() => setSelected(template)} className="cursor-pointer">
                <TemplatePreview
                  storefront={storefront}
                  document={built.pages[0].document}
                  theme={built.theme}
                  navigation={built.navigation}
                  products={data.products}
                  categories={data.categories}
                  scale={0.27}
                  height={260}
                />
              </div>
              <div className="border-t p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{template.name}</p>
                  <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                    {NICHES.find(n => n.id === template.niche)?.label}
                  </span>
                </div>
                {template.stored ? (
                  <p className="mt-1 flex gap-1 text-xs">
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-blue-700">{template.stored.mine ? "Your template" : "Shared"}</span>
                    {template.stored.status === "hidden" ? <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-800">Hidden</span> : null}
                  </p>
                ) : null}
                <p className="mt-1 text-sm text-gray-600">{template.tagline}</p>
                <p className="mt-1 text-xs text-gray-500">
                  {template.pages.map(p => pageLabel(p.path)).join(" · ")} · {THEME_PRESETS[template.theme.preset]?.label ?? "Custom"} theme
                </p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => setSelected(template)} className={button}>
                    Preview and use
                  </button>
                  {template.stored && (template.stored.mine || (template.stored.shared && isPlatformAdmin)) ? (
                    <button type="button" onClick={() => removeStored(template)} className={`${button} text-red-700`}>
                      Delete
                    </button>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <SaveAsTemplateForm
        storefront={storefront}
        data={data}
        canShare={isPlatformAdmin}
        onSaved={name => {
          setNotice(`${name} saved. It's in the templates above.`);
          loadStored();
        }}
      />

      {aiDesign ? (
        <ApplyTemplateDialog
          key={aiDesign.key}
          template={{ ...AI_TEMPLATE_STUB, theme: aiDesign.built.theme }}
          prebuilt={aiDesign.built}
          onRegenerate={() => {
            setAiDesign(null);
            setRegenerate(n => n + 1);
          }}
          storefront={storefront}
          context={context}
          data={data}
          onClose={() => setAiDesign(null)}
          onApplied={updated => {
            if (updated) onStorefrontChange(updated);
            merchantApi.listPages(storefront.id).then(list => setData(d => d && { ...d, pages: list }), () => undefined);
          }}
        />
      ) : null}

      {legacy ? (
        <ApplyTemplateDialog
          key={legacy.key}
          template={legacy.template}
          prebuilt={legacy.built}
          storefront={storefront}
          context={context}
          data={data}
          onClose={() => setLegacy(null)}
          onApplied={updated => {
            if (updated) onStorefrontChange(updated);
            merchantApi.listPages(storefront.id).then(list => setData(d => d && { ...d, pages: list }), () => undefined);
          }}
        />
      ) : null}

      {selected ? (
        <ApplyTemplateDialog
          key={selected.id}
          template={selected}
          storefront={storefront}
          context={context}
          data={data}
          onClose={() => setSelected(null)}
          onApplied={updated => {
            if (updated) onStorefrontChange(updated);
            merchantApi.listPages(storefront.id).then(list => setData(d => d && { ...d, pages: list }), () => undefined);
          }}
        />
      ) : null}
    </div>
  );
}

function ApplyTemplateDialog({
  template,
  prebuilt,
  onRegenerate,
  storefront,
  context,
  data,
  onClose,
  onApplied,
}: {
  template: StoreTemplate;
  /** An already built design (AI): shown as is, without category mapping. */
  prebuilt?: BuiltTemplate;
  /** AI designs: ask for another design. */
  onRegenerate?: () => void;
  storefront: StorefrontSummary;
  context: TemplateContext;
  data: StoreData;
  onClose: () => void;
  onApplied: (storefront: StorefrontSummary | null) => void;
}) {
  const { token } = useAuth();
  const [mapping, setMapping] = useState<CategoryMapping>(() => suggestMapping(template, context.categories));
  const [paths, setPaths] = useState<string[]>(() => (prebuilt?.pages ?? template.pages).map(p => p.path));
  const [useTheme, setUseTheme] = useState(true);
  const hasMenus = Boolean(storefront.navigation && (storefront.navigation.header.length || storefront.navigation.footer.length));
  const [useMenus, setUseMenus] = useState(!hasMenus);
  const [previewPath, setPreviewPath] = useState("/");
  const [state, setState] = useState<{ status: "idle" } | { status: "saving"; message: string } | { status: "done"; saved: string[] } | { status: "error"; message: string }>({
    status: "idle",
  });

  const built: BuiltTemplate = useMemo(() => prebuilt ?? buildTemplate(template, context, mapping), [prebuilt, template, context, mapping]);
  const existing = new Map(data.pages.map(p => [p.path, p]));
  const previewPage = built.pages.find(p => p.path === previewPath) ?? built.pages[0];
  const busy = state.status === "saving";

  async function apply() {
    setState({ status: "saving", message: "Saving…" });
    try {
      const result = await saveBuiltTemplate(
        storefront,
        built,
        { paths, theme: useTheme, navigation: useMenus },
        { token, onProgress: message => setState({ status: "saving", message }) },
      );
      setState({ status: "done", saved: result.saved });
      onApplied(result.storefront);
    } catch (e) {
      setState({ status: "error", message: apiErrorMessage(e, "Could not apply the template") });
    }
  }

  if (state.status === "done") {
    return (
      <Dialog
        open
        onClose={onClose}
        title={`${template.name} applied`}
        footer={
          <>
            <button type="button" className={button} onClick={onClose}>
              Back to templates
            </button>
            <Link href={`/builder/${storefront.id}?path=/`} className={primaryButton}>
              Open the editor
            </Link>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <p>
            Saved as drafts: {state.saved.map(pageLabel).join(", ") || "no pages"}
            {useTheme ? ", and the theme" : ""}.
          </p>
          <p className="text-gray-600">
            Shoppers still see your current store. Open each page in the editor, make it yours, then press <strong>Publish</strong>. Publishing
            any page also makes the new theme live.
          </p>
          {useMenus ? <p className="text-gray-600">Your header and footer menus were updated and are already live.</p> : null}
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      open
      wide
      onClose={busy ? () => undefined : onClose}
      title={prebuilt ? template.name : `Use the ${template.name} template`}
      description={template.tagline}
      footer={
        <>
          {state.status === "saving" ? <span className="mr-auto self-center text-sm text-gray-500" role="status">{state.message}</span> : null}
          {state.status === "error" ? <span className="mr-auto self-center text-sm text-red-700" role="alert">{state.message}</span> : null}
          <button type="button" className={button} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          {onRegenerate ? (
            <button type="button" className={button} onClick={onRegenerate} disabled={busy}>
              Try another design
            </button>
          ) : null}
          <button type="button" className={primaryButton} onClick={apply} disabled={busy || (!paths.length && !useTheme && !useMenus)}>
            {busy ? "Applying…" : "Apply as drafts"}
          </button>
        </>
      }
    >
      <div className="space-y-6 text-sm">
        <section>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">Preview</h3>
            {built.pages.map(p => (
              <button
                key={p.path}
                type="button"
                aria-pressed={previewPage.path === p.path}
                onClick={() => setPreviewPath(p.path)}
                className={`rounded-full border px-2.5 py-0.5 text-xs ${previewPage.path === p.path ? "border-blue-200 bg-blue-50 font-medium text-blue-700" : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"}`}
              >
                {pageLabel(p.path)}
              </button>
            ))}
          </div>
          <div className="max-h-[360px] overflow-y-auto rounded border">
            <TemplatePreview
              storefront={storefront}
              document={previewPage.document}
              theme={useTheme ? built.theme : storefront.themeDraft ?? storefront.theme ?? { preset: "classic" }}
              navigation={useMenus ? built.navigation : storefront.navigation ?? built.navigation}
              products={data.products}
              categories={data.categories}
              scale={0.56}
              height={1400}
            />
          </div>
        </section>

        {!prebuilt && template.categorySlots.length ? (
          <section>
            <h3 className="font-semibold">Your categories</h3>
            <p className="mb-3 text-gray-600">Choose which of your categories fills each part of the template.</p>
            {data.categories.length === 0 ? (
              <p className="rounded bg-amber-50 p-3 text-amber-800">
                You have no categories yet, so these sections will show all your products. You can add categories later in the Categories tab.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {template.categorySlots.map(slot => (
                  <label key={slot.id} className="block">
                    <span className="mb-1 block text-gray-600">{slot.label}</span>
                    <select
                      className={fieldInput}
                      value={mapping[slot.id] ?? ""}
                      onChange={e => setMapping(m => ({ ...m, [slot.id]: e.target.value }))}
                    >
                      <option value="">None (show all products)</option>
                      {data.categories.map(c => (
                        <option key={c.slug} value={c.slug}>
                          {c.name} ({c.productCount})
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            )}
          </section>
        ) : null}

        <section>
          <h3 className="mb-2 font-semibold">What to apply</h3>
          <fieldset className="space-y-2">
            <legend className="sr-only">Pages</legend>
            {built.pages.map(p => {
              const current = existing.get(p.path);
              return (
                <label key={p.path} className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={paths.includes(p.path)}
                    onChange={e => setPaths(list => (e.target.checked ? [...list, p.path] : list.filter(x => x !== p.path)))}
                  />
                  <span>
                    {pageLabel(p.path)} page <span className="text-gray-500">({p.path})</span>
                    {current ? (
                      <span className="block text-xs text-amber-700">
                        Replaces your current draft of this page{current.publishedAt ? ". The live version stays until you publish." : "."}
                        {current.hasUnpublishedChanges ? " Unpublished edits on it will be lost." : ""}
                      </span>
                    ) : null}
                  </span>
                </label>
              );
            })}
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-0.5" checked={useTheme} onChange={e => setUseTheme(e.target.checked)} />
              <span>
                Theme: {THEME_PRESETS[built.theme.preset].label}
                {built.theme.primaryColor ? ` with ${built.theme.primaryColor}` : ""}
                <span className="block text-xs text-gray-500">Saved as a draft; goes live with your next publish.</span>
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-0.5" checked={useMenus} onChange={e => setUseMenus(e.target.checked)} />
              <span>
                Header and footer menus
                <span className={`block text-xs ${hasMenus ? "text-amber-700" : "text-gray-500"}`}>
                  {hasMenus ? "Replaces your current menus. Menus go live as soon as they are saved." : "Menus go live as soon as they are saved."}
                </span>
              </span>
            </label>
          </fieldset>
        </section>
      </div>
    </Dialog>
  );
}

const AI_TEMPLATE_STUB: StoreTemplate = {
  id: "ai",
  name: "Your AI design",
  niche: "general",
  tagline: "Designed from your description, with your own products and categories. Check the wording before you publish.",
  theme: { preset: "classic" },
  categorySlots: [],
  pages: [],
  navigation: { header: [], footer: [] },
};

/** Brief for the AI designer; calls the generate route and hands the checked design to the apply dialog. */
function AiDesignForm({
  storefront,
  regenerate,
  prefill,
  onDesigned,
}: {
  storefront: StorefrontSummary;
  /** "Redesign it with AI" on a legacy site: fills the form from the old site. */
  prefill?: { description: string; niche: NicheId; key: number } | null;
  /** Bumped by "Try another design": re-sends the last brief. */
  regenerate: number;
  onDesigned: (built: BuiltTemplate) => void;
}) {
  const { token } = useAuth();
  const [brief, setBrief] = useState<StoreBrief>({ niche: "general", description: "", style: "modern", pages: [...AI_PAGES] });
  const [useColor, setUseColor] = useState(false);
  const [color, setColor] = useState("#2563eb");
  const [state, setState] = useState<{ status: "idle" } | { status: "working" } | { status: "error"; message: string }>({ status: "idle" });
  const handled = useRef(regenerate);
  const sectionRef = useRef<HTMLElement>(null);
  const [credits, setCredits] = useState<AiCredits | null>(null);
  const [notice, setNotice] = useState("");

  // The balance, and a pack bought in Checkout (we come back with ?credits_session=…).
  useEffect(() => {
    let cancelled = false;
    const url = new URL(window.location.href);
    const session = url.searchParams.get("credits_session");
    async function load() {
      if (session) {
        url.searchParams.delete("credits_session");
        window.history.replaceState(null, "", url.toString());
        try {
          const result = await merchantApi.confirmAiCredits(session);
          if (!cancelled) setNotice(result.pending ? "Your payment is still processing; your credits will appear shortly." : result.granted ? `Added ${result.granted} AI credits.` : "");
        } catch (e) {
          if (!cancelled) setNotice(apiErrorMessage(e, "Could not add your credits"));
        }
      }
      try {
        const balance = await merchantApi.getAiCredits();
        if (!cancelled) setCredits(balance);
      } catch {
        // Older backends have no credits endpoint; the form still works.
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!prefill) return;
    setBrief(b => ({ ...b, description: prefill.description.slice(0, 1000), niche: prefill.niche }));
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    sectionRef.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }, [prefill]);

  async function generate() {
    setState({ status: "working" });
    try {
      const res = await fetch("/api/storefront-v2/generate", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ storefrontId: storefront.id, brief: { ...brief, ...(useColor ? { primaryColor: color } : {}) } }),
      });
      const body = (await res.json().catch(() => ({}))) as { data?: BuiltTemplate; error?: string; credits?: AiCredits | null };
      if (body.credits) setCredits(c => (c ? { ...c, ...body.credits } : c));
      if (!res.ok || !body.data) throw new Error(body.error || "Could not design your store");
      setState({ status: "idle" });
      setNotice("");
      onDesigned(body.data);
    } catch (e) {
      setState({ status: "error", message: e instanceof Error ? e.message : "Could not design your store" });
    }
  }

  // "Try another design" from the preview: run the same brief again.
  const generateRef = useRef(generate);
  generateRef.current = generate;
  useEffect(() => {
    if (handled.current === regenerate) return;
    handled.current = regenerate;
    void generateRef.current();
  }, [regenerate]);

  const working = state.status === "working";
  const sitePrice = credits?.prices.find(p => p.action === "site")?.credits ?? null;
  const costLabel = credits?.firstSiteFree ? " · free" : sitePrice !== null ? ` · ${sitePrice} credits` : "";
  return (
    <section ref={sectionRef} className={card} aria-labelledby="ai-design-heading">
      <h2 id="ai-design-heading" className="text-lg font-semibold">
        Design with AI
      </h2>
      <p className="mt-1 text-sm text-gray-600">
        Describe your store and AI builds a theme and pages from our section library, using your products and categories. You can
        preview it before anything is saved.
      </p>
      <form
        className="mt-4 grid gap-4 text-sm md:grid-cols-2"
        onSubmit={e => {
          e.preventDefault();
          void generate();
        }}
      >
        <label className="block md:col-span-2">
          <span className="mb-1 block text-gray-600">What do you sell, and who for?</span>
          <textarea
            className={fieldInput}
            rows={3}
            maxLength={1000}
            required
            minLength={10}
            value={brief.description}
            placeholder="e.g. Hand-poured soy candles and ceramic vases, made in our Leeds studio, for people who love calm, cosy homes."
            onChange={e => setBrief(b => ({ ...b, description: e.target.value }))}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-gray-600">Type of store</span>
          <select className={fieldInput} value={brief.niche} onChange={e => setBrief(b => ({ ...b, niche: e.target.value as NicheId }))}>
            {NICHES.map(n => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-gray-600">Style</span>
          <select className={fieldInput} value={brief.style} onChange={e => setBrief(b => ({ ...b, style: e.target.value as StyleId }))}>
            {(Object.keys(STYLES) as StyleId[]).map(id => (
              <option key={id} value={id}>
                {STYLES[id].split(":")[0]}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="flex flex-wrap items-center gap-4">
          <legend className="mb-1 text-gray-600">Pages</legend>
          {AI_PAGES.map(path => (
            <label key={path} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={brief.pages.includes(path)}
                onChange={e =>
                  setBrief(b => ({ ...b, pages: e.target.checked ? AI_PAGES.filter(p => p === path || b.pages.includes(p)) : b.pages.filter(p => p !== path) }))
                }
              />
              {pageLabel(path)}
            </label>
          ))}
        </fieldset>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={useColor} onChange={e => setUseColor(e.target.checked)} />
            Use my brand colour
          </label>
          {useColor ? (
            <input type="color" aria-label="Brand colour" value={color} onChange={e => setColor(e.target.value)} className="h-8 w-10 cursor-pointer border-0 bg-transparent p-0" />
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <button type="submit" className={primaryButton} disabled={working || !brief.pages.length}>
            {working ? "Designing…" : `Design my store${costLabel}`}
          </button>
          <span role="status" aria-live="polite" className={`text-sm ${state.status === "error" ? "text-red-700" : "text-gray-500"}`}>
            {working ? "This usually takes under a minute." : state.status === "error" ? state.message : ""}
          </span>
        </div>
      </form>
      {credits ? <AiCreditsPanel credits={credits} notice={notice} /> : notice ? <p className="mt-4 text-sm text-gray-600">{notice}</p> : null}
    </section>
  );
}

function packPrice(amountMinor: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amountMinor / 100);
  } catch {
    return `${(amountMinor / 100).toFixed(2)} ${currency}`;
  }
}

/** Credits left this month and in packs, and the packs to buy more (Stripe Checkout). */
function AiCreditsPanel({ credits, notice }: { credits: AiCredits; notice: string }) {
  const [buying, setBuying] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function buy(packId: string) {
    setBuying(packId);
    setError("");
    try {
      const { url } = await merchantApi.buyAiCredits(packId, window.location.href);
      window.location.assign(url);
    } catch (e) {
      setError(apiErrorMessage(e, "Could not start checkout"));
      setBuying(null);
    }
  }

  return (
    <div className="mt-4 border-t pt-4 text-sm">
      <p className="text-gray-700">
        <span className="font-medium">{credits.total} AI credits left</span>
        <span className="text-gray-500">
          {" "}
          ({credits.included} of {credits.allowance} monthly, reset on the 1st{credits.purchased ? ` · ${credits.purchased} bought` : ""})
        </span>
        {credits.firstSiteFree ? <span className="ml-2 rounded bg-green-50 px-1.5 py-0.5 text-xs text-green-800">Your first design is free</span> : null}
      </p>
      {notice ? (
        <p role="status" className="mt-1 text-gray-600">
          {notice}
        </p>
      ) : null}
      {credits.packs.length ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-gray-600">Buy credits:</span>
          {credits.packs.map(pack => (
            <button key={pack.id} type="button" className={button} disabled={buying !== null} onClick={() => void buy(pack.id)}>
              {buying === pack.id ? "Opening checkout…" : `${pack.credits} for ${packPrice(pack.amountMinor, pack.currency)}`}
            </button>
          ))}
        </div>
      ) : null}
      {error ? <p className="mt-2 text-red-700">{error}</p> : null}
    </div>
  );
}

/** Saves this store's page drafts, theme and menus as a template (the merchant's own, or shared by a platform admin). */
function SaveAsTemplateForm({
  storefront,
  data,
  canShare,
  onSaved,
}: {
  storefront: StorefrontSummary;
  data: StoreData;
  canShare: boolean;
  onSaved: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(`${storefront.name} template`);
  const [niche, setNiche] = useState<NicheId>("general");
  const [tagline, setTagline] = useState("");
  const [shared, setShared] = useState(false);
  const [state, setState] = useState<{ status: "idle" | "saving" } | { status: "error"; message: string }>({ status: "idle" });

  async function save() {
    setState({ status: "saving" });
    try {
      const pages = [];
      for (const record of data.pages) {
        const page = await merchantApi.getPage(storefront.id, record.path);
        if (page?.draft) pages.push({ path: page.path, title: page.title, document: page.draft });
      }
      if (!pages.some(p => p.path === "/")) {
        setState({ status: "error", message: "Save a home page first: a template starts from the home page." });
        return;
      }
      const template = templateFromStore({
        storeName: storefront.name,
        theme: storefront.themeDraft ?? storefront.theme,
        navigation: storefront.navigation,
        pages,
        categories: data.categories.map(c => ({ slug: c.slug, name: c.name })),
      });
      await merchantApi.createTemplate({ name: name.trim(), niche, tagline: tagline.trim(), template, shared: canShare && shared });
      setState({ status: "idle" });
      setOpen(false);
      onSaved(name.trim());
    } catch (e) {
      setState({ status: "error", message: apiErrorMessage(e, "Could not save the template") });
    }
  }

  if (!open) {
    return (
      <div className="rounded-lg border bg-white p-4 text-sm">
        <p className="font-medium">Reuse this design</p>
        <p className="mt-1 text-gray-600">Save this store&apos;s pages, theme and menus as a template to start another store from it.</p>
        <button type="button" className={`${button} mt-3`} onClick={() => setOpen(true)}>
          Save this store as a template
        </button>
      </div>
    );
  }

  return (
    <form
      className="space-y-3 rounded-lg border bg-white p-4 text-sm"
      onSubmit={e => {
        e.preventDefault();
        save();
      }}
    >
      <p className="font-medium">Save this store as a template</p>
      <p className="text-gray-600">Uses your saved drafts. Your categories become slots that each store maps to its own categories.</p>
      <label className="block">
        <span className="mb-1 block text-gray-600">Name</span>
        <input className={fieldInput} value={name} maxLength={80} required onChange={e => setName(e.target.value)} />
      </label>
      <label className="block">
        <span className="mb-1 block text-gray-600">Type of store</span>
        <select className={fieldInput} value={niche} onChange={e => setNiche(e.target.value as NicheId)}>
          {NICHES.map(n => (
            <option key={n.id} value={n.id}>
              {n.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-gray-600">One-line description (optional)</span>
        <input className={fieldInput} value={tagline} maxLength={200} onChange={e => setTagline(e.target.value)} />
      </label>
      {canShare ? (
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={shared} onChange={e => setShared(e.target.checked)} />
          Share with every store (platform admin)
        </label>
      ) : null}
      {state.status === "error" ? <p className="rounded bg-red-50 p-2 text-red-700" role="alert">{state.message}</p> : null}
      <div className="flex gap-2">
        <button type="submit" className={primaryButton} disabled={state.status === "saving" || !name.trim()}>
          {state.status === "saving" ? "Saving…" : "Save template"}
        </button>
        <button type="button" className={button} onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
