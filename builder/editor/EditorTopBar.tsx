"use client";

/**
 * The page editor's top bar from the Stitch design (stitch_storefront/store_builder):
 * back to stores · store / page switcher · device, undo/redo · status pill, preview, history, menus, save, publish.
 * Rendered through Puck's `header` override, so it can read Puck's history and viewport state.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createUsePuck } from "@puckeditor/core";
import {
  ArrowLeftIcon,
  ArrowTopRightOnSquareIcon,
  ArrowUturnLeftIcon,
  ArrowUturnRightIcon,
  Bars3BottomLeftIcon,
  ChevronDownIcon,
  ClockIcon,
  ComputerDesktopIcon,
  DevicePhoneMobileIcon,
  DeviceTabletIcon,
  DocumentTextIcon,
  PlusIcon,
} from "@heroicons/react/20/solid";
import type { BuilderPageRecord, StorefrontSummary } from "../types";

const usePuck = createUsePuck();

/** Preview widths for the device toggle (also passed to Puck as its viewports). */
export const EDITOR_VIEWPORTS = [
  { width: 1280, height: "auto" as const, label: "Desktop" },
  { width: 768, height: "auto" as const, label: "Tablet" },
  { width: 390, height: "auto" as const, label: "Mobile" },
];
const DEVICE_ICONS = [ComputerDesktopIcon, DeviceTabletIcon, DevicePhoneMobileIcon];

export type EditorStatus = { tone: "live" | "draft" | "unsaved" | "new"; label: string };

const STATUS_STYLES: Record<EditorStatus["tone"], { pill: string; dot: string }> = {
  live: { pill: "bg-green-50 text-green-800", dot: "bg-green-600" },
  draft: { pill: "bg-amber-50 text-amber-800", dot: "bg-amber-500" },
  unsaved: { pill: "bg-blue-50 text-blue-800", dot: "bg-blue-600" },
  new: { pill: "bg-zinc-100 text-zinc-700", dot: "bg-zinc-400" },
};

const iconButton =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:pointer-events-none disabled:opacity-40";
const outlineButton =
  "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-3 text-[13px] font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50";

function initials(name: string) {
  return (
    name
      .split(/[\s-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(w => w[0]!.toUpperCase())
      .join("") || "S"
  );
}

function pageName(page: { path: string; title?: string | null }) {
  if (page.path === "/") return "Home";
  return page.title?.trim() || page.path.slice(1).replace(/[-/]/g, " ").replace(/^\w/, c => c.toUpperCase());
}

export function EditorTopBar({
  storefront,
  path,
  pages,
  status,
  flash,
  busy,
  dirty,
  liveUrl,
  onPreview,
  onSave,
  onPublish,
  onHistory,
  onMenus,
}: {
  storefront: StorefrontSummary;
  path: string;
  pages: BuilderPageRecord[] | null;
  status: EditorStatus;
  flash: string | null;
  busy: "saving" | "publishing" | "previewing" | null;
  dirty: boolean;
  liveUrl: string;
  onPreview: () => void;
  onSave: () => void;
  onPublish: () => void;
  onHistory: () => void;
  onMenus: () => void;
}) {
  const router = useRouter();
  const history = usePuck(s => s.history);
  const viewportWidth = usePuck(s => s.appState.ui.viewports.current.width);
  const dispatch = usePuck(s => s.dispatch);
  // Where the page menu opens; fixed, because Puck's header area clips overflowing content.
  const [menu, setMenu] = useState<{ top: number; left: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const list = pages ?? [];
  const known = list.some(p => p.path === path) ? list : [...list, { path, title: null } as BuilderPageRecord];
  const current = known.find(p => p.path === path) ?? { path, title: null };

  function openPage(target: string) {
    setMenu(null);
    if (target === path) return;
    if (dirty && !window.confirm("You have unsaved changes on this page. Leave without saving?")) return;
    router.push(`/builder/${storefront.id}?path=${encodeURIComponent(target)}`);
  }

  function newPage() {
    const name = window.prompt("New page address, e.g. faq or our-story");
    if (!name) return;
    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9/-]+/g, "-")
      .replace(/^[-/]+|[-/]+$/g, "");
    if (slug) openPage(`/${slug}`);
  }

  function setDevice(width: number) {
    dispatch({ type: "setUi", ui: ui => ({ viewports: { ...ui.viewports, current: { width, height: "auto" } } }) });
  }

  const style = STATUS_STYLES[status.tone];

  return (
    <header className="stitch-editor-bar grid h-14 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-zinc-200 bg-white px-3 font-sans text-zinc-900">
      {/* Left: back, store, page switcher */}
      <div className="flex min-w-0 items-center gap-2">
        <Link href={`/builder/${storefront.id}/templates`} className={iconButton} title="Back to store" aria-label="Back to store">
          <ArrowLeftIcon className="h-4 w-4" />
        </Link>
        <span className="h-5 w-px bg-zinc-200" aria-hidden />
        <span className="flex min-w-0 items-center gap-2 px-1">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-600 text-[11px] font-semibold text-white">
            {initials(storefront.name || storefront.handle)}
          </span>
          <span className="hidden truncate text-sm font-semibold lg:inline">{storefront.name}</span>
        </span>
        <span className="text-zinc-300" aria-hidden>
          /
        </span>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={e => {
              const r = e.currentTarget.getBoundingClientRect();
              setMenu(m => (m ? null : { top: r.bottom + 6, left: r.left }));
            }}
            aria-haspopup="menu"
            aria-expanded={Boolean(menu)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-zinc-700 hover:bg-zinc-100"
          >
            <DocumentTextIcon className="h-4 w-4 text-zinc-400" />
            <span className="max-w-40 truncate">{pageName(current)}</span>
            <ChevronDownIcon className="h-4 w-4 text-zinc-400" />
          </button>
          {menu ? (
            <div
              role="menu"
              style={{ top: menu.top, left: menu.left }}
              className="fixed z-50 w-64 rounded-xl border border-zinc-200 bg-white p-1 shadow-lg"
            >
              {known.map(p => (
                <button
                  key={p.path}
                  type="button"
                  role="menuitem"
                  onClick={() => openPage(p.path)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-zinc-50 ${p.path === path ? "font-semibold text-blue-700" : "text-zinc-700"}`}
                >
                  <span className="truncate">{pageName(p)}</span>
                  <span className="shrink-0 font-mono text-[11px] text-zinc-400">{p.path}</span>
                </button>
              ))}
              <div className="my-1 h-px bg-zinc-100" />
              <button type="button" role="menuitem" onClick={newPage} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-zinc-700 hover:bg-zinc-50">
                <PlusIcon className="h-4 w-4 text-zinc-400" />
                New page
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Centre: device, undo/redo */}
      <div className="flex items-center gap-2">
        <div role="group" aria-label="Preview device" className="hidden items-center rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 md:flex">
          {EDITOR_VIEWPORTS.map((v, i) => {
            const Icon = DEVICE_ICONS[i];
            const active = viewportWidth === v.width;
            return (
              <button
                key={v.label}
                type="button"
                onClick={() => setDevice(v.width)}
                aria-pressed={active}
                aria-label={`${v.label} preview`}
                title={`${v.label} (${v.width}px)`}
                className={`inline-flex h-7 w-8 items-center justify-center rounded-md ${active ? "bg-white text-blue-700 shadow-sm" : "text-zinc-500 hover:text-zinc-800"}`}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
        </div>
        <div className="flex items-center">
          <button type="button" className={iconButton} onClick={() => history.back()} disabled={!history.hasPast} title="Undo" aria-label="Undo">
            <ArrowUturnLeftIcon className="h-4 w-4" />
          </button>
          <button type="button" className={iconButton} onClick={() => history.forward()} disabled={!history.hasFuture} title="Redo" aria-label="Redo">
            <ArrowUturnRightIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Right: status, actions */}
      <div className="flex min-w-0 items-center justify-end gap-2">
        <span role="status" aria-live="polite" className={`hidden items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium xl:inline-flex ${flash ? STATUS_STYLES.live.pill : style.pill}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${flash ? STATUS_STYLES.live.dot : style.dot}`} aria-hidden />
          {flash ?? status.label}
        </span>
        <a href={liveUrl} target="_blank" rel="noreferrer" className={iconButton} title="View live page" aria-label="View live page">
          <ArrowTopRightOnSquareIcon className="h-4 w-4" />
        </a>
        <button type="button" className={iconButton} onClick={onMenus} title="Menus" aria-label="Menus">
          <Bars3BottomLeftIcon className="h-4 w-4" />
        </button>
        <button type="button" className={iconButton} onClick={onHistory} title="Version history" aria-label="Version history">
          <ClockIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={outlineButton}
          disabled={busy !== null}
          onClick={onPreview}
          title="Open your saved draft in a new tab (unsaved changes are saved first)"
        >
          {busy === "previewing" ? "Opening…" : "Preview"}
        </button>
        <button type="button" className={outlineButton} disabled={busy !== null} onClick={onSave}>
          {busy === "saving" ? "Saving…" : "Save draft"}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={onPublish}
          className="inline-flex h-8 items-center whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          {busy === "publishing" ? "Publishing…" : "Publish"}
        </button>
      </div>
    </header>
  );
}
