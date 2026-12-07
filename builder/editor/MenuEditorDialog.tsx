"use client";

import { useEffect, useState } from "react";
import { LinkFieldInput } from "../fields/LinkField";
import { apiErrorMessage, merchantApi } from "../merchantApi";
import type { MenuItem, Navigation, StorefrontSummary } from "../types";
import { EMPTY_NAVIGATION } from "../types";
import { Dialog } from "./Dialog";

type MenuKey = keyof Navigation;

/** Editor-only row key, so reordering keeps each row's link picker state; dropped on save. */
type Row = Omit<MenuItem, "children"> & { _key?: string; children?: Row[] };

let rowCounter = 0;
const newKey = () => `row-${++rowCounter}`;
const withKeys = (items: MenuItem[]): Row[] =>
  items.map(item => ({ ...item, _key: newKey(), children: item.children ? withKeys(item.children) : undefined }));
const keyedNavigation = (navigation: Navigation | undefined): Navigation => ({
  header: withKeys((navigation ?? EMPTY_NAVIGATION).header),
  footer: withKeys((navigation ?? EMPTY_NAVIGATION).footer),
});

// Same limits as the backend (validateNavigation).
const LIMITS = { header: 12, footer: 8, children: 12, label: 60 };

const MENUS: { key: MenuKey; label: string; help: string; childLabel: string }[] = [
  {
    key: "header",
    label: "Header menu",
    help: "Links across the top of every page. Add sub-items to make a dropdown.",
    childLabel: "Dropdown link",
  },
  {
    key: "footer",
    label: "Footer menu",
    help: "Items with sub-items become footer columns; the rest appear under your store name.",
    childLabel: "Column link",
  },
];

/** Finds the first problem the backend would reject, so the merchant sees it before saving. */
function problemOf(navigation: Navigation): string | null {
  for (const menu of MENUS) {
    for (const item of navigation[menu.key]) {
      if (!item.label.trim()) return `${menu.label}: every item needs a label.`;
      if (!item.href && !item.children?.length) return `${menu.label}: "${item.label}" needs a link or sub-items.`;
      for (const child of item.children ?? []) {
        if (!child.label.trim()) return `${menu.label}: every sub-item of "${item.label}" needs a label.`;
        if (!child.href) return `${menu.label}: "${child.label}" needs a link.`;
      }
    }
  }
  return null;
}

/** Drops empty links and sub-item lists before saving. */
function clean(items: MenuItem[]): MenuItem[] {
  return items.map(item => {
    const out: MenuItem = { label: item.label.trim() };
    if (item.href) out.href = item.href;
    if (item.children?.length) out.children = item.children.map(c => ({ label: c.label.trim(), href: c.href }));
    return out;
  });
}

function move<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const target = index + dir;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function MenuEditorDialog({
  open,
  onClose,
  storefront,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  storefront: StorefrontSummary;
  onSaved: (storefront: StorefrontSummary) => void;
}) {
  const [tab, setTab] = useState<MenuKey>("header");
  const [navigation, setNavigation] = useState<Navigation>(() => keyedNavigation(storefront.navigation));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Start from the saved menus each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setNavigation(keyedNavigation(storefront.navigation));
    setError(null);
  }, [open, storefront.navigation]);

  const menu = MENUS.find(m => m.key === tab)!;
  const items = navigation[tab] as Row[];
  const setItems = (next: Row[]) => setNavigation(n => ({ ...n, [tab]: next }));
  const updateItem = (index: number, patch: Partial<Row>) =>
    setItems(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const save = async () => {
    const problem = problemOf(navigation);
    if (problem) return setError(problem);
    setSaving(true);
    setError(null);
    try {
      const saved = await merchantApi.saveNavigation(storefront.id, { header: clean(navigation.header), footer: clean(navigation.footer) });
      onSaved(saved);
    } catch (e) {
      setError(apiErrorMessage(e, "Could not save menus"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title="Navigation menus"
      description="Menus are shared by every page and go live as soon as you save them."
      footer={
        <>
          <button type="button" onClick={onClose} className="rounded border px-3 py-1.5 text-sm hover:bg-gray-50">
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="rounded bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save menus"}
          </button>
        </>
      }
    >
      <div role="tablist" aria-label="Menu" className="mb-4 inline-flex rounded-lg border p-1">
        {MENUS.map(m => (
          <button
            key={m.key}
            type="button"
            role="tab"
            aria-selected={tab === m.key}
            onClick={() => setTab(m.key)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${tab === m.key ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100"}`}
          >
            {m.label} ({navigation[m.key].length})
          </button>
        ))}
      </div>
      <p className="mb-4 text-sm text-gray-500">{menu.help}</p>

      {error ? (
        <p role="alert" className="mb-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <ol className="space-y-3">
        {items.map((item, i) => (
          <li key={item._key ?? i} className="rounded-lg border bg-gray-50 p-3">
            <MenuItemEditor
              item={item}
              index={i}
              count={items.length}
              onChange={patch => updateItem(i, patch)}
              onMove={dir => setItems(move(items, i, dir))}
              onRemove={() => setItems(items.filter((_, j) => j !== i))}
            />
            <div className="mt-3 border-l-2 border-gray-200 pl-4">
              {(item.children ?? []).map((child, j, children) => (
                <div key={child._key ?? j} className="mb-3 rounded-lg border bg-white p-3">
                  <MenuItemEditor
                    item={child}
                    index={j}
                    count={children.length}
                    nested
                    onChange={patch => updateItem(i, { children: children.map((c, k) => (k === j ? { ...c, ...patch } : c)) })}
                    onMove={dir => updateItem(i, { children: move(children, j, dir) })}
                    onRemove={() => updateItem(i, { children: children.filter((_, k) => k !== j) })}
                  />
                </div>
              ))}
              <button
                type="button"
                disabled={(item.children?.length ?? 0) >= LIMITS.children}
                onClick={() => updateItem(i, { children: [...(item.children ?? []), { label: "", href: "", _key: newKey() }] })}
                className="text-sm font-medium text-blue-700 hover:underline disabled:text-gray-400 disabled:no-underline"
              >
                + Add {menu.childLabel.toLowerCase()}
              </button>
            </div>
          </li>
        ))}
      </ol>
      {items.length === 0 ? <p className="rounded-lg border border-dashed py-6 text-center text-sm text-gray-500">No links yet.</p> : null}
      <button
        type="button"
        disabled={items.length >= LIMITS[tab]}
        onClick={() => setItems([...items, { label: "", href: "", _key: newKey() }])}
        className="mt-3 rounded border px-3 py-1.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
      >
        + Add link
      </button>
      {items.length >= LIMITS[tab] ? <span className="ml-2 text-xs text-gray-500">Up to {LIMITS[tab]} items</span> : null}
    </Dialog>
  );
}

function MenuItemEditor({
  item,
  index,
  count,
  nested,
  onChange,
  onMove,
  onRemove,
}: {
  item: MenuItem;
  index: number;
  count: number;
  nested?: boolean;
  onChange: (patch: Partial<MenuItem>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const name = item.label || (nested ? "sub-item" : "item");
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-start">
      <label className="block text-sm">
        <span className="mb-1 block text-xs font-semibold text-gray-600">Label</span>
        <input
          value={item.label}
          maxLength={LIMITS.label}
          onChange={e => onChange({ label: e.target.value })}
          placeholder={nested ? "e.g. Shoes" : "e.g. Shop"}
          className="w-full rounded border bg-white px-2 py-1.5 text-sm"
        />
      </label>
      <LinkFieldInput
        label={nested ? "Link" : item.children?.length ? "Link (optional)" : "Link"}
        value={item.href}
        onChange={href => onChange({ href })}
      />
      <div className="flex gap-1 sm:pt-5">
        <IconButton label={`Move ${name} up`} disabled={index === 0} onClick={() => onMove(-1)}>
          ↑
        </IconButton>
        <IconButton label={`Move ${name} down`} disabled={index === count - 1} onClick={() => onMove(1)}>
          ↓
        </IconButton>
        <IconButton label={`Remove ${name}`} onClick={onRemove}>
          ✕
        </IconButton>
      </div>
    </div>
  );
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="h-8 w-8 rounded border bg-white text-sm hover:bg-gray-100 disabled:opacity-40"
    >
      {children}
    </button>
  );
}
