/**
 * v2 store header and footer, rendered by the page root from the storefront's
 * menus (see BuilderMetadata.store). No client JS: dropdowns and the mobile
 * menu are native <details> elements, so this works in server renders.
 */

import type { MenuItem, StoreChromeData } from "../types";
import { CartButton } from "../commerce/CartButton";
import { safeHref } from "./safeHref";

const border = { borderColor: "var(--sf-border)" };

function StoreMark({ name, logo }: { name: string; logo: string | null }) {
  return (
    // Plain <a>: storefront pages are served through the host rewrite, and the same markup renders in the editor.
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a href="/" className="flex min-w-0 items-center gap-2.5 font-bold">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="h-9 w-9 shrink-0 object-contain" style={{ borderRadius: "var(--sf-radius)" }} />
      ) : null}
      <span className="truncate text-lg">{name}</span>
    </a>
  );
}

function DesktopItem({ item }: { item: MenuItem }) {
  if (!item.children?.length) {
    return (
      <a href={safeHref(item.href)} className="rounded px-3 py-2 text-sm font-medium hover:opacity-70">
        {item.label}
      </a>
    );
  }
  return (
    <details className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-1 rounded px-3 py-2 text-sm font-medium hover:opacity-70">
        {item.label}
        <span aria-hidden className="text-xs transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div
        className="absolute left-0 top-full z-30 mt-1 min-w-48 border p-1.5 shadow-lg"
        style={{ ...border, background: "var(--sf-bg)", borderRadius: "var(--sf-radius)" }}
      >
        {item.href ? (
          <a href={safeHref(item.href)} className="block rounded px-3 py-2 text-sm font-semibold hover:opacity-70">
            View all
          </a>
        ) : null}
        {item.children.map((child, i) => (
          <a key={i} href={safeHref(child.href)} className="block rounded px-3 py-2 text-sm hover:opacity-70">
            {child.label}
          </a>
        ))}
      </div>
    </details>
  );
}

function AccountLink() {
  return (
    <a href="/account" aria-label="Your account" className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:opacity-70">
      <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </svg>
    </a>
  );
}

export function StoreHeader({ name, logo, navigation, accounts }: StoreChromeData) {
  const items = navigation.header;
  return (
    <header className="sticky top-0 z-20 border-b" style={{ ...border, background: "var(--sf-bg)" }}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
        <StoreMark name={name} logo={logo} />
        <div className="flex items-center gap-1 md:gap-3">
        {items.length ? (
          <>
            <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
              {items.map((item, i) => (
                <DesktopItem key={i} item={item} />
              ))}
            </nav>
            <details className="group md:hidden">
              <summary
                className="flex cursor-pointer list-none items-center gap-2 border px-3 py-1.5 text-sm font-medium"
                style={{ ...border, borderRadius: "var(--sf-radius)" }}
              >
                <span aria-hidden>☰</span> Menu
              </summary>
              <nav
                aria-label="Main"
                className="absolute inset-x-0 top-16 max-h-[70vh] overflow-y-auto border-b px-6 py-3 shadow-lg"
                style={{ ...border, background: "var(--sf-bg)" }}
              >
                <ul className="divide-y" style={border}>
                  {items.map((item, i) => (
                    <li key={i} className="py-1" style={border}>
                      {item.href ? (
                        <a href={safeHref(item.href)} className="block py-2 font-medium">
                          {item.label}
                        </a>
                      ) : (
                        <span className="block py-2 font-medium">{item.label}</span>
                      )}
                      {item.children?.length ? (
                        <ul className="pb-2 pl-4">
                          {item.children.map((child, j) => (
                            <li key={j}>
                              <a href={safeHref(child.href)} className="block py-1.5 text-sm" style={{ color: "var(--sf-muted)" }}>
                                {child.label}
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </nav>
            </details>
          </>
        ) : null}
        {accounts ? <AccountLink /> : null}
        <CartButton />
        </div>
      </div>
    </header>
  );
}

export function StoreFooter({ name, logo, navigation }: StoreChromeData) {
  const groups = navigation.footer.filter(item => item.children?.length);
  const links = navigation.footer.filter(item => !item.children?.length && item.href);
  return (
    <footer className="mt-auto border-t" style={{ ...border, background: "var(--sf-surface)" }}>
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid gap-10 md:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div>
            <StoreMark name={name} logo={logo} />
            {links.length ? (
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {links.map((item, i) => (
                  <li key={i}>
                    <a href={safeHref(item.href)} className="hover:underline" style={{ color: "var(--sf-muted)" }}>
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {groups.map((group, i) => (
            <nav key={i} aria-label={group.label}>
              <h2 className="mb-3 text-sm font-semibold">
                {group.href ? <a href={safeHref(group.href)}>{group.label}</a> : group.label}
              </h2>
              <ul className="space-y-2 text-sm">
                {group.children!.map((child, j) => (
                  <li key={j}>
                    <a href={safeHref(child.href)} className="hover:underline" style={{ color: "var(--sf-muted)" }}>
                      {child.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="mt-10 border-t pt-6 text-xs" style={{ ...border, color: "var(--sf-muted)" }}>
          © {new Date().getFullYear()} {name}
        </p>
      </div>
    </footer>
  );
}
