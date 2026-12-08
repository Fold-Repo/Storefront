"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bars3Icon, ChevronRightIcon, MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { UserProfileDropdown } from "@/components/nav/UserProfileDropdown";
import { useAuth } from "@/contexts/AuthContext";
import { getBreadcrumbs } from "./nav";
import { btnClass, cx } from "./ui";
import { useActiveStore } from "./useActiveStore";
import { openCommandPalette } from "./CommandPalette";

interface TopNavProps {
    onMenuClick?: () => void;
}

/** Stitch top bar: 56px, store > page breadcrumb, ⌘K search, Edit store, account. */
export const TopNav: React.FC<TopNavProps> = ({ onMenuClick }) => {
    const { user } = useAuth();
    const { active } = useActiveStore();
    const pathname = usePathname() || "";
    // "Store name > Orders": the store replaces the Home crumb.
    const crumbs = getBreadcrumbs(pathname);
    if (crumbs.length && active?.companyName && pathname.startsWith("/dashboard")) {
        crumbs[0] = { ...crumbs[0], label: active.companyName };
        if (crumbs.length === 1) crumbs.push({ label: "Home" });
    }

    // Read after mount so the server and client render the same text.
    const [isMac, setIsMac] = React.useState(true);
    React.useEffect(() => setIsMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);

    return (
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-4 lg:px-6">
            <div className="flex min-w-0 items-center gap-3">
                <button
                    onClick={onMenuClick}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 lg:hidden"
                    aria-label="Open menu"
                >
                    <Bars3Icon className="h-[18px] w-[18px]" />
                </button>
                <nav aria-label="Breadcrumb" className="min-w-0">
                    <ol className="flex items-center gap-1">
                        {crumbs.map((c, i) => {
                            const last = i === crumbs.length - 1;
                            return (
                                <li key={i} className={cx("min-w-0 items-center gap-1", last ? "flex" : "hidden sm:flex")}>
                                    {i > 0 && <ChevronRightIcon className="hidden h-4 w-4 shrink-0 text-zinc-400 sm:block" />}
                                    {last || !c.href ? (
                                        <span
                                            className={cx("truncate", last ? "text-sm font-medium text-zinc-900" : "text-[13px] text-zinc-500")}
                                            aria-current={last ? "page" : undefined}
                                        >
                                            {c.label}
                                        </span>
                                    ) : (
                                        <Link href={c.href} className="truncate text-[13px] text-zinc-500 hover:text-zinc-900">
                                            {c.label}
                                        </Link>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                </nav>
            </div>

            <button
                type="button"
                onClick={openCommandPalette}
                className="hidden w-72 items-center justify-between gap-6 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-zinc-500 transition-colors duration-150 hover:bg-zinc-100 md:flex"
            >
                <span className="flex items-center gap-2">
                    <MagnifyingGlassIcon className="h-4 w-4" />
                    <span className="text-[13px]">Search orders, products…</span>
                </span>
                <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-500">{isMac ? "⌘K" : "Ctrl K"}</kbd>
            </button>

            <div className="flex shrink-0 items-center gap-2">
                <button
                    type="button"
                    onClick={openCommandPalette}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50 md:hidden"
                    aria-label="Search"
                >
                    <MagnifyingGlassIcon className="h-[18px] w-[18px]" />
                </button>
                <div className="hidden sm:block">
                    <Link href="/builder" className={btnClass("secondary", "px-3 py-1.5 text-xs shadow-none")}>
                        Edit store
                    </Link>
                </div>
                {user && (
                    <UserProfileDropdown
                        user={{
                            firstname: user.firstname || "",
                            lastname: user.lastname || "",
                            email: user.email || "",
                        }}
                    />
                )}
            </div>
        </header>
    );
};
