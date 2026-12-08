"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Dialog } from "../editor/Dialog";
import { apiErrorMessage, merchantApi } from "../merchantApi";
import { THEME_PRESETS } from "../theme";
import type { AdminCategory, BuilderPageRecord, CatalogProduct, StorefrontSummary } from "../types";
import { buildTemplate, suggestMapping, type BuiltTemplate } from "../templates/apply";
import { TEMPLATES } from "../templates/library";
import { saveBuiltTemplate } from "../templates/saveToStore";
import { TemplatePreview } from "../templates/TemplatePreview";
import { NICHES, type CategoryMapping, type NicheId, type StoreTemplate, type TemplateContext } from "../templates/types";
import { toCatalogProduct } from "../templates/preview";
import { button, fieldInput, primaryButton } from "./AdminShell";
import { useAuth } from "@/contexts/AuthContext";

interface StoreData {
  categories: AdminCategory[];
  products: CatalogProduct[];
  pages: BuilderPageRecord[];
}

const PAGE_LABELS: Record<string, string> = { "/": "Home", "/about": "About", "/faq": "Help & FAQ" };
const pageLabel = (path: string) => PAGE_LABELS[path] ?? path;

/** Store templates by niche: preview with the merchant's own products, map categories, apply as drafts. */
export function TemplatesAdmin({ storefront, onStorefrontChange }: { storefront: StorefrontSummary; onStorefrontChange: (s: StorefrontSummary) => void }) {
  const [data, setData] = useState<StoreData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [niche, setNiche] = useState<NicheId | "all">("all");
  const [selected, setSelected] = useState<StoreTemplate | null>(null);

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

  const shown = TEMPLATES.filter(t => niche === "all" || t.niche === niche);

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

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by type of store">
        {[{ id: "all" as const, label: "All" }, ...NICHES].map(n => (
          <button
            key={n.id}
            type="button"
            aria-pressed={niche === n.id}
            onClick={() => setNiche(n.id)}
            className={`rounded-full border px-3 py-1 text-sm ${niche === n.id ? "border-gray-900 bg-gray-900 text-white" : "bg-white hover:bg-gray-100"}`}
          >
            {n.label}
          </button>
        ))}
      </div>

      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map(template => {
          const built = buildTemplate(template, context);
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
                <p className="mt-1 text-sm text-gray-600">{template.tagline}</p>
                <p className="mt-1 text-xs text-gray-500">
                  {template.pages.map(p => pageLabel(p.path)).join(" · ")} · {THEME_PRESETS[template.theme.preset].label} theme
                </p>
                <button type="button" onClick={() => setSelected(template)} className={`${button} mt-3`}>
                  Preview and use
                </button>
              </div>
            </li>
          );
        })}
      </ul>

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
  storefront,
  context,
  data,
  onClose,
  onApplied,
}: {
  template: StoreTemplate;
  storefront: StorefrontSummary;
  context: TemplateContext;
  data: StoreData;
  onClose: () => void;
  onApplied: (storefront: StorefrontSummary | null) => void;
}) {
  const { token } = useAuth();
  const [mapping, setMapping] = useState<CategoryMapping>(() => suggestMapping(template, context.categories));
  const [paths, setPaths] = useState<string[]>(() => template.pages.map(p => p.path));
  const [useTheme, setUseTheme] = useState(true);
  const hasMenus = Boolean(storefront.navigation && (storefront.navigation.header.length || storefront.navigation.footer.length));
  const [useMenus, setUseMenus] = useState(!hasMenus);
  const [previewPath, setPreviewPath] = useState("/");
  const [state, setState] = useState<{ status: "idle" } | { status: "saving"; message: string } | { status: "done"; saved: string[] } | { status: "error"; message: string }>({
    status: "idle",
  });

  const built: BuiltTemplate = useMemo(() => buildTemplate(template, context, mapping), [template, context, mapping]);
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
      title={`Use the ${template.name} template`}
      description={template.tagline}
      footer={
        <>
          {state.status === "saving" ? <span className="mr-auto self-center text-sm text-gray-500" role="status">{state.message}</span> : null}
          {state.status === "error" ? <span className="mr-auto self-center text-sm text-red-700" role="alert">{state.message}</span> : null}
          <button type="button" className={button} onClick={onClose} disabled={busy}>
            Cancel
          </button>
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
                className={`rounded-full border px-2.5 py-0.5 text-xs ${previewPage.path === p.path ? "border-gray-900 bg-gray-900 text-white" : "hover:bg-gray-100"}`}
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

        {template.categorySlots.length ? (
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
