"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDoubleLeftIcon, ChevronDoubleRightIcon, ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";
import { NAV_CONSTANT } from "@/constants";
import { NAV_GROUPS, isNavActive } from "./nav";
import { cx } from "./ui";

interface SidebarNavProps {
    collapsed?: boolean;
    onNavigate?: () => void;
}

/** The nav list itself, shared by the desktop sidebar and the mobile drawer. */
export const SidebarNav: React.FC<SidebarNavProps> = ({ collapsed = false, onNavigate }) => {
    const pathname = usePathname() || "";

    return (
        <nav className="flex-1 space-y-6" aria-label="Dashboard">
            {NAV_GROUPS.map((group, gi) => (
                <div key={gi}>
                    {group.label &&
                        (collapsed ? (
                            <div className="mx-auto mb-2 h-px w-6 bg-zinc-200" aria-hidden />
                        ) : (
                            <p className="mb-1.5 px-3 text-xs font-medium text-zinc-400">{group.label}</p>
                        ))}
                    <ul className="space-y-0.5">
                        {group.items.map((item) => {
                            const active = isNavActive(item, pathname);
                            const Icon = item.icon;
                            return (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        onClick={onNavigate}
                                        title={collapsed ? item.label : undefined}
                                        aria-current={active ? "page" : undefined}
                                        className={cx(
                                            "group flex items-center gap-3 rounded-lg text-sm font-medium transition-colors",
                                            collapsed ? "justify-center p-2.5" : "px-3 py-2",
                                            active ? "bg-white text-zinc-900 shadow-sm ring-1 ring-zinc-200" : "text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900"
                                        )}
                                    >
                                        <Icon className={cx("h-5 w-5 shrink-0", active ? "text-blue-600" : "text-zinc-400 group-hover:text-zinc-600")} />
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
    <Link href="/dashboard" onClick={onNavigate} className={cx("flex items-center", collapsed && "justify-center")}>
        {collapsed ? (
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">S</span>
        ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={NAV_CONSTANT.LOGOS.dark} alt="StoreFront" className="h-8 w-auto" />
        )}
    </Link>
);

interface SidebarProps {
    collapsed: boolean;
    onToggle: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggle }) => (
    <aside
        className={cx(
            "hidden lg:flex h-screen shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 transition-[width] duration-200",
            collapsed ? "w-[72px] px-3" : "w-60 px-3"
        )}
    >
        <div className={cx("flex h-16 items-center", collapsed ? "justify-center" : "px-3")}>
            <SidebarLogo collapsed={collapsed} />
        </div>

        <div className="flex-1 overflow-y-auto py-2 no-scrollbar">
            <SidebarNav collapsed={collapsed} />
        </div>

        <div className="space-y-1 border-t border-zinc-200 py-3">
            {!collapsed && (
                <a
                    href="/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900"
                >
                    <ArrowTopRightOnSquareIcon className="h-5 w-5 text-zinc-400" />
                    View live store
                </a>
            )}
            <button
                type="button"
                onClick={onToggle}
                className={cx(
                    "flex w-full items-center gap-3 rounded-lg text-sm font-medium text-zinc-500 hover:bg-zinc-200/50 hover:text-zinc-900",
                    collapsed ? "justify-center p-2.5" : "px-3 py-2"
                )}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={collapsed ? "Expand sidebar" : undefined}
            >
                {collapsed ? <ChevronDoubleRightIcon className="h-5 w-5" /> : <ChevronDoubleLeftIcon className="h-5 w-5 text-zinc-400" />}
                {!collapsed && "Collapse"}
            </button>
        </div>
    </aside>
);
