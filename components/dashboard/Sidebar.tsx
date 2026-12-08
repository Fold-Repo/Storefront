"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
    ArrowTopRightOnSquareIcon,
    BuildingStorefrontIcon,
    ChevronUpDownIcon,
    CheckIcon,
    PlusIcon,
} from "@heroicons/react/24/outline";
import { NAV_GROUPS, isNavActive } from "./nav";
import { cx } from "./ui";
import { useActiveStore, storeInitials } from "./useActiveStore";
import { getSubdomainUrl, getSubdomainWithDomain } from "@/utils/domain";

/* Stitch sidebar items: 18px icon inline with a 14px/500 label, 8px radius. */
const itemBase = "group flex items-center gap-3 rounded-lg text-sm font-medium transition-colors duration-150";

interface SidebarNavProps {
    collapsed?: boolean;
    onNavigate?: () => void;
}

/** The nav list itself, shared by the desktop sidebar and the mobile drawer. */
export const SidebarNav: React.FC<SidebarNavProps> = ({ collapsed = false, onNavigate }) => {
    const pathname = usePathname() || "";

    return (
        <nav className="flex flex-col gap-4" aria-label="Dashboard">
            {NAV_GROUPS.map((group, gi) => (
                <div key={gi} className="flex flex-col gap-1">
                    {group.label &&
                        (collapsed ? (
                            <div className="mx-auto my-1 h-px w-6 bg-zinc-200" aria-hidden />
                        ) : (
                            <p className="px-2 pb-0.5 text-xs font-medium text-zinc-500">{group.label}</p>
                        ))}
                    <ul className="flex flex-col gap-0.5">
                        {group.items.map((item) => {
                            const active = isNavActive(item, pathname);
                            const Icon = active && item.activeIcon ? item.activeIcon : item.icon;
                            return (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        onClick={onNavigate}
                                        title={collapsed ? item.label : undefined}
                                        aria-current={active ? "page" : undefined}
                                        className={cx(
                                            itemBase,
                                            collapsed ? "justify-center p-2" : "px-2 py-1.5",
                                            active ? "bg-[#EFF6FF] text-[#1D4ED8]" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                                        )}
                                    >
                                        <Icon className={cx("h-[18px] w-[18px] shrink-0", active ? "text-[#2563EB]" : "text-zinc-500 group-hover:text-zinc-700")} />
                                        {!collapsed && <span className="truncate">{item.label}</span>}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            ))}
        </nav>
    );
};

export const SidebarLogo: React.FC<{ collapsed?: boolean; onNavigate?: () => void }> = ({ collapsed, onNavigate }) => (
    <Link href="/dashboard" onClick={onNavigate} className={cx("flex items-center gap-2", collapsed && "justify-center")}>
        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white">
            <BuildingStorefrontIcon className="h-[18px] w-[18px]" />
        </span>
        {!collapsed && <span className="text-base font-semibold tracking-tight text-zinc-900">StoreFront</span>}
    </Link>
);

/** Store switcher card under the logo (Stitch: initials, name, subdomain, unfold icon). */
export const StoreSwitcher: React.FC<{ collapsed?: boolean; onNavigate?: () => void }> = ({ collapsed, onNavigate }) => {
    const { sites, active, loading, select } = useActiveStore();
    const [open, setOpen] = React.useState(false);
    const router = useRouter();
    const ref = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    if (loading && !active) {
        return <div className={cx("h-[46px] animate-pulse rounded-lg bg-zinc-100", collapsed && "mx-auto w-9")} />;
    }

    const name = active?.companyName || "No storefront yet";
    const initials = active ? storeInitials(active.companyName) : "+";

    const createNew = () => {
        setOpen(false);
        onNavigate?.();
        router.push("/dashboard?new=1");
    };

    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                onClick={() => (sites.length ? setOpen((o) => !o) : createNew())}
                aria-haspopup="listbox"
                aria-expanded={open}
                title={collapsed ? name : undefined}
                className={cx(
                    "flex w-full items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 text-left transition-colors duration-150 hover:bg-zinc-100",
                    collapsed ? "justify-center p-1.5" : "justify-between p-2"
                )}
            >
                <span className="flex min-w-0 items-center gap-2">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#EFF6FF] text-xs font-medium text-[#1D4ED8]">{initials}</span>
                    {!collapsed && (
                        <span className="min-w-0">
                            <span className="block truncate text-sm font-medium leading-tight text-zinc-900">{name}</span>
                            <span className="block truncate text-xs leading-tight text-zinc-500">
                                {active ? getSubdomainWithDomain(active.subdomain) : "Create one to start selling"}
                            </span>
                        </span>
                    )}
                </span>
                {!collapsed && <ChevronUpDownIcon className="h-4 w-4 shrink-0 text-zinc-500" />}
            </button>

            {open && (
                <div
                    role="listbox"
                    className={cx(
                        "absolute z-50 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg",
                        collapsed ? "left-full top-0 ml-2 w-64" : "left-0 right-0 mt-1"
                    )}
                >
                    <p className="px-3 pb-1 pt-2.5 text-xs font-medium text-zinc-500">Your stores</p>
                    <ul className="max-h-64 overflow-y-auto p-1">
                        {sites.map((site) => {
                            const selected = site.subdomain === active?.subdomain;
                            return (
                                <li key={site.subdomain}>
                                    <button
                                        type="button"
                                        role="option"
                                        aria-selected={selected}
                                        onClick={() => {
                                            select(site);
                                            setOpen(false);
                                        }}
                                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-zinc-50"
                                    >
                                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-[11px] font-medium text-zinc-700">
                                            {storeInitials(site.companyName)}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-medium text-zinc-900">{site.companyName}</span>
                                            <span className="block truncate font-mono text-[11px] text-zinc-500">{site.subdomain}</span>
                                        </span>
                                        {selected && <CheckIcon className="h-4 w-4 shrink-0 text-[#2563EB]" />}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                    <div className="border-t border-zinc-100 p-1">
                        <button type="button" onClick={createNew} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50">
                            <PlusIcon className="h-4 w-4 text-zinc-500" />
                            Create storefront
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

/** "View live store" points at the active store's own address. */
export const LiveStoreLink: React.FC<{ collapsed?: boolean }> = ({ collapsed }) => {
    const { active } = useActiveStore();
    if (!active) return null;
    return (
        <a
            href={getSubdomainUrl(active.subdomain)}
            target="_blank"
            rel="noopener noreferrer"
            title={collapsed ? "View live store" : undefined}
            className={cx(itemBase, "text-zinc-900 hover:bg-zinc-100", collapsed ? "justify-center p-2" : "px-2 py-1.5")}
        >
            <ArrowTopRightOnSquareIcon className="h-[18px] w-[18px] shrink-0 text-zinc-500" />
            {!collapsed && "View live store"}
        </a>
    );
};

interface SidebarProps {
    collapsed: boolean;
    onToggle: () => void;
}

/** Panel icon with a chevron, like Material's left_panel_close / left_panel_open. */
const CollapseIcon: React.FC<{ collapsed: boolean }> = ({ collapsed }) => (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-[18px] w-[18px] shrink-0" aria-hidden>
        <rect x="2.75" y="3.75" width="14.5" height="12.5" rx="2" />
        <path d="M7.5 3.75v12.5" />
        <path d={collapsed ? "M11 8l2 2-2 2" : "M13 8l-2 2 2 2"} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggle }) => (
    <aside
        className={cx(
            "hidden h-screen shrink-0 flex-col border-r border-zinc-200 bg-white transition-[width] duration-200 lg:flex",
            collapsed ? "w-[68px]" : "w-60"
        )}
    >
        <div className="flex flex-col gap-3 p-3">
            <div className={cx("flex h-8 items-center", collapsed ? "justify-center" : "px-1")}>
                <SidebarLogo collapsed={collapsed} />
            </div>
            <StoreSwitcher collapsed={collapsed} />
        </div>

        <div className="no-scrollbar flex-1 overflow-y-auto px-3 pb-3 pt-1">
            <SidebarNav collapsed={collapsed} />
        </div>

        <div className="flex flex-col gap-1 border-t border-zinc-200 p-3">
            <LiveStoreLink collapsed={collapsed} />
            <button
                type="button"
                onClick={onToggle}
                className={cx(itemBase, "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900", collapsed ? "justify-center p-2" : "px-2 py-1.5")}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={collapsed ? "Expand sidebar" : undefined}
            >
                <CollapseIcon collapsed={collapsed} />
                {!collapsed && "Collapse"}
            </button>
        </div>
    </aside>
);
