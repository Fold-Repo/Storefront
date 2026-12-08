"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bars3Icon, ChevronRightIcon, PaintBrushIcon } from "@heroicons/react/24/outline";
import { UserProfileDropdown } from "@/components/nav/UserProfileDropdown";
import { useAuth } from "@/contexts/AuthContext";
import { getBreadcrumbs } from "./nav";
import { btnClass } from "./ui";

interface TopNavProps {
    onMenuClick?: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({ onMenuClick }) => {
    const { user } = useAuth();
    const pathname = usePathname() || "";
    const crumbs = getBreadcrumbs(pathname);

    return (
        <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/85 backdrop-blur-md">
            <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                <div className="flex min-w-0 items-center gap-2">
                    <button
                        onClick={onMenuClick}
                        className="-ml-2 rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 lg:hidden"
                        aria-label="Open menu"
                    >
                        <Bars3Icon className="h-6 w-6" />
                    </button>
                    <nav aria-label="Breadcrumb" className="min-w-0">
                        <ol className="flex items-center gap-1.5 text-sm">
                            {crumbs.map((c, i) => {
                                const last = i === crumbs.length - 1;
                                // On small screens only show the current page.
                                return (
                                    <li key={i} className={`items-center gap-1.5 min-w-0 ${last ? "flex" : "hidden sm:flex"}`}>
                                        {i > 0 && <ChevronRightIcon className="hidden h-3.5 w-3.5 shrink-0 text-zinc-300 sm:block" />}
                                        {last || !c.href ? (
                                            <span className={`truncate ${last ? "font-medium text-zinc-900" : "text-zinc-500"}`} aria-current={last ? "page" : undefined}>
                                                {c.label}
                                            </span>
                                        ) : (
                                            <Link href={c.href} className="truncate text-zinc-500 hover:text-zinc-900">
                                                {c.label}
                                            </Link>
                                        )}
                                    </li>
                                );
                            })}
                        </ol>
                    </nav>
                </div>

                <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    <div className="hidden sm:block">
                        <Link href="/builder" className={btnClass("secondary")}>
                            <PaintBrushIcon className="h-4 w-4" />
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
            </div>
        </header>
    );
};
