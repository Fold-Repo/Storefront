"use client";

import { Puck } from "@puckeditor/core";
// no-external: avoids Puck's CDN font, which the app CSP blocks.
import "@puckeditor/core/no-external.css";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { STARTER_HOME, builderConfig, pageForStorage, themeOf, withTheme } from "@/builder/config";
import { BuilderEditorProvider } from "@/builder/editorContext";
import { HistoryDialog } from "@/builder/editor/HistoryDialog";
import { MenuEditorDialog } from "@/builder/editor/MenuEditorDialog";
import { apiErrorMessage, merchantApi } from "@/builder/merchantApi";
import { EMPTY_NAVIGATION, type BuilderMetadata, type BuilderPageRecord, type PageDocument, type StorefrontSummary } from "@/builder/types";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; storefront: StorefrontSummary; page: BuilderPageRecord | null; document: PageDocument };

/** JSON with object keys sorted, so key order (Postgres jsonb reorders keys) never counts as a change. */
function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  );
}

/** Page content + theme, without resolved catalog data: what "unsaved changes" compares. */
function fingerprint(document: PageDocument): string {
  return stableStringify({ page: pageForStorage(document), theme: themeOf(document) });
}

function storefrontUrl(storefront: StorefrontSummary, path: string) {
  if (storefront.customDomain) return `https://${storefront.customDomain}${path}`;
  if (typeof window !== "undefined" && window.location.hostname === "localhost") {
    return `http://${storefront.handle}.localhost:${window.location.port || 3000}${path}`;
  }
  const domain = process.env.NEXT_PUBLIC_STOREFRONT_DOMAIN || process.env.NEXT_PUBLIC_MAIN_DOMAIN || "dfoldlab.co.uk";
  return `https://${storefront.handle}.${domain}${path}`;
}

function BuilderEditor() {
  const params = useParams<{ storefrontId: string }>();
  const searchParams = useSearchParams();
  const path = searchParams.get("path") || "/";
  const storefrontId = Number(params.storefrontId);
  const { isAuthenticated, loading: authLoading, token } = useAuth();
  // Errors use toasts; success is shown inline in the header because the app's
  // top-right toast area sits over the Publish button.
  const { showError } = useToast();
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 3000);
    return () => clearTimeout(timer);
  }, [flash]);

  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [busy, setBusy] = useState<"saving" | "publishing" | "previewing" | null>(null);
  const [dialog, setDialog] = useState<"history" | "menus" | null>(null);
  // Puck reads `data` only on mount; bumping this remounts the editor (e.g. after a restore).
  const [editorKey, setEditorKey] = useState(0);
  const [dirty, setDirty] = useState(false);
  const latest = useRef<PageDocument | null>(null);
  // Fingerprint of the last saved document (without resolved catalog data).
  const savedFingerprint = useRef<string>("");

  // Load once per storefront/page. Puck only reads `data` on mount, so reloading while the
  // merchant edits (e.g. when auth state re-renders) would desync the saved copy from the editor.
  const loadedKey = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    const key = `${storefrontId}:${path}`;
    if (loadedKey.current === key) return;
    loadedKey.current = key;
    // No cancellation: the guard above means this load is the only one for the key.
    (async () => {
      try {
        const storefronts = await merchantApi.listStorefronts();
        const storefront = storefronts.find(s => s.id === storefrontId);
        if (!storefront) throw new Error("Storefront not found for your business");
        const page = await merchantApi.getPage(storefront.id, path);
        const base = (page?.draft ?? (path === "/" ? STARTER_HOME : { root: { props: {} }, content: [] })) as PageDocument;
        // The theme belongs to the store: show the store's draft theme in this page's root fields.
        const storeTheme = storefront.themeDraft ?? storefront.theme ?? base.root?.props?.theme ?? { preset: "classic" as const };
        const document = withTheme(base, storeTheme);
        latest.current = document;
        savedFingerprint.current = page ? fingerprint(document) : "";
        setState({ status: "ready", storefront, page, document });
      } catch (error) {
        loadedKey.current = null; // allow a retry
        setState({ status: "error", message: apiErrorMessage(error, "Could not load the builder") });
      }
    })();
  }, [isAuthenticated, storefrontId, path]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  /** Clears the live-store cache so shoppers see a publish (or menu change) now, not after 5 minutes. */
  const clearLiveCache = useCallback(
    async (id: number) => {
      const cleared = await fetch("/api/storefront-v2/revalidate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ storefrontId: id }),
      }).then(r => r.ok, () => false);
      if (!cleared) console.warn("Saved, but the live cache could not be cleared; the store refreshes within 5 minutes.");
    },
    [token],
  );

  const save = useCallback(
    async (publish: boolean): Promise<boolean> => {
      if (state.status !== "ready" || !latest.current) return false;
      setBusy(publish ? "publishing" : "saving");
      try {
        const title = (latest.current.root?.props as { title?: string } | undefined)?.title;
        const clean = pageForStorage(latest.current);
        const storefront = await merchantApi.saveThemeDraft(state.storefront.id, themeOf(latest.current));
        let page = await merchantApi.saveDraft(state.storefront.id, path, clean, title);
        if (publish) {
          page = await merchantApi.publish(state.storefront.id, path);
          await clearLiveCache(state.storefront.id);
        }
        savedFingerprint.current = fingerprint(latest.current);
        // After publish the draft theme is live too.
        setState({ ...state, page, storefront: publish ? { ...storefront, theme: storefront.themeDraft ?? storefront.theme } : storefront });
        setDirty(false);
        setFlash(publish ? "Published — your store is live" : "Draft saved");
        return true;
      } catch (error) {
        showError(apiErrorMessage(error, publish ? "Publish failed" : "Save failed"));
        return false;
      } finally {
        setBusy(null);
      }
    },
    [state, path, showError, clearLiveCache],
  );

  /** Saves unsaved edits, then opens the saved draft in a new tab through a signed preview link. */
  const preview = useCallback(async () => {
    if (state.status !== "ready") return;
    // Open the tab now, inside the click, so popup blockers allow it; point it at the link once ready.
    const tab = window.open("", "_blank");
    try {
      if (dirty && !(await save(false))) {
        tab?.close();
        return;
      }
      setBusy("previewing");
      const { token: previewToken } = await merchantApi.createPreviewToken(state.storefront.id);
      const url = `${storefrontUrl(state.storefront, path)}?preview=${encodeURIComponent(previewToken)}`;
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        window.location.assign(url);
      }
    } catch (error) {
      tab?.close();
      showError(apiErrorMessage(error, "Could not open a preview"));
    } finally {
      setBusy(null);
    }
  }, [state, dirty, save, path, showError]);

  const onRestored = useCallback(
    (page: BuilderPageRecord, version: number) => {
      if (state.status !== "ready" || !page.draft) return;
      // The theme belongs to the store, so keep the one being edited.
      const document = withTheme(page.draft, themeOf(latest.current ?? state.document));
      latest.current = document;
      savedFingerprint.current = fingerprint(document);
      setState({ ...state, page, document });
      setDirty(false);
      setEditorKey(k => k + 1);
      setDialog(null);
      setFlash(`Restored v${version} to draft`);
    },
    [state],
  );

  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Link href={`/signin?callbackUrl=${encodeURIComponent(`/builder/${storefrontId}`)}`} className="text-blue-600 underline">
          Sign in to edit your store
        </Link>
      </div>
    );
  }

  if (state.status === "loading") {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-blue-600" />
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4">
        <p className="text-red-600">{state.message}</p>
        <Link href="/builder" className="text-blue-600 underline">
          Back to my storefronts
        </Link>
      </div>
    );
  }

  const { storefront, page, document } = state;
  const metadata: BuilderMetadata = {
    storefrontKey: storefront.handle,
    store: { name: storefront.name, logo: storefront.logo, navigation: storefront.navigation ?? EMPTY_NAVIGATION },
  };
  const themePending =
    Boolean(storefront.themeDraft) && JSON.stringify(storefront.themeDraft) !== JSON.stringify(storefront.theme);
  const status = dirty
    ? "Unsaved changes"
    : page?.hasUnpublishedChanges || themePending
      ? "Draft not published"
      : page?.version
        ? `Published v${page.version}`
        : "Not published";

  return (
    <div className="h-screen">
      <BuilderEditorProvider value={{ storefrontId: storefront.id, storefrontKey: storefront.handle }}>
      <Puck
        key={editorKey}
        config={builderConfig}
        data={document}
        metadata={metadata}
        headerTitle={`${storefront.name} · ${path}`}
        onChange={data => {
          latest.current = data as PageDocument;
          // Puck also fires onChange when resolveData loads products; only real edits count.
          setDirty(fingerprint(latest.current) !== savedFingerprint.current);
        }}
        overrides={{
          headerActions: () => (
            <div className="flex items-center gap-2">
              <span role="status" aria-live="polite" className={`mr-2 text-xs ${flash ? "font-semibold text-green-700" : "text-gray-500"}`}>
                {flash ?? status}
              </span>
              <Link href="/builder" className="whitespace-nowrap rounded border px-3 py-1.5 text-sm hover:bg-gray-50">
                Exit
              </Link>
              <a
                href={storefrontUrl(storefront, path)}
                target="_blank"
                rel="noreferrer"
                className="whitespace-nowrap rounded border px-3 py-1.5 text-sm hover:bg-gray-50"
              >
                View live
              </a>
              <button type="button" onClick={() => setDialog("menus")} className="whitespace-nowrap rounded border px-3 py-1.5 text-sm hover:bg-gray-50">
                Menus
              </button>
              <button type="button" onClick={() => setDialog("history")} className="whitespace-nowrap rounded border px-3 py-1.5 text-sm hover:bg-gray-50">
                History
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={preview}
                title="Open your saved draft in a new tab (unsaved changes are saved first)"
                className="whitespace-nowrap rounded border px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-50"
              >
                {busy === "previewing" ? "Opening…" : "Preview"}
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => save(false)}
                className="whitespace-nowrap rounded border px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-50"
              >
                {busy === "saving" ? "Saving…" : "Save draft"}
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => save(true)}
                className="whitespace-nowrap rounded bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {busy === "publishing" ? "Publishing…" : "Publish"}
              </button>
            </div>
          ),
        }}
      />
      <HistoryDialog
        open={dialog === "history"}
        onClose={() => setDialog(null)}
        storefrontId={storefront.id}
        path={path}
        hasUnsavedChanges={dirty}
        onRestored={onRestored}
      />
      <MenuEditorDialog
        open={dialog === "menus"}
        onClose={() => setDialog(null)}
        storefront={storefront}
        onSaved={async saved => {
          setState({ ...state, storefront: { ...storefront, navigation: saved.navigation } });
          setDialog(null);
          setFlash("Menus saved and live");
          await clearLiveCache(storefront.id);
        }}
      />
      </BuilderEditorProvider>
    </div>
  );
}

export default function BuilderPage() {
  return (
    <Suspense fallback={null}>
      <BuilderEditor />
    </Suspense>
  );
}
