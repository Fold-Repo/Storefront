"use client";

/**
 * The merchant admin frame from the Stitch design: sidebar (collapsible),
 * mobile drawer, 56px top bar and the ⌘K palette around a scrolling page.
 * Used by /dashboard and by the store builder's admin pages, so both look like one app.
 */

import React, { useCallback, useEffect, useState } from "react";
import { Sidebar } from "./Sidebar";
import { MobileSidebar } from "./MobileSidebar";
import { TopNav } from "./TopNav";
import { CommandPalette } from "./CommandPalette";
import { dashboardSans, dashboardMono } from "./fonts";

const COLLAPSE_KEY = "dashboard_sidebar_collapsed";

// Point Tailwind's font-sans / font-mono at the Stitch fonts inside the admin only.
const fontVars = {
    "--font-sans": "var(--font-dashboard-sans), ui-sans-serif, system-ui, sans-serif",
    "--font-mono": "var(--font-dashboard-mono), ui-monospace, monospace",
} as React.CSSProperties;

export function DashboardChrome({ children }: { children: React.ReactNode }) {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);

    // Read after mount so the server and first client render match.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    }, []);

    const toggleCollapsed = () => {
        setCollapsed((c) => {
            localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
            return !c;
        });
    };

    const closeMobile = useCallback(() => setMobileMenuOpen(false), []);

    return (
        <div
            className={`${dashboardSans.variable} ${dashboardMono.variable} flex h-screen overflow-hidden bg-[#FAFAFA] font-sans text-zinc-900 antialiased [color-scheme:light]`}
            style={fontVars}
        >
            <Sidebar collapsed={collapsed} onToggle={toggleCollapsed} />
            <MobileSidebar isOpen={mobileMenuOpen} onClose={closeMobile} />
            <CommandPalette />

            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                <TopNav onMenuClick={() => setMobileMenuOpen(true)} />
                <main className="flex-1 overflow-y-auto">
                    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
                </main>
            </div>
        </div>
    );
}
