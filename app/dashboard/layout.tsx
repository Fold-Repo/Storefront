"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileSidebar } from "@/components/dashboard/MobileSidebar";
import { TopNav } from "@/components/dashboard/TopNav";
import { CommandPalette } from "@/components/dashboard/CommandPalette";
import { CurrencyPrompt } from "@/components/dashboard/CurrencyPicker";
import { dashboardSans, dashboardMono } from "@/components/dashboard/fonts";

const COLLAPSE_KEY = "dashboard_sidebar_collapsed";

// Point Tailwind's font-sans / font-mono at the Stitch fonts inside the dashboard only.
const fontVars = {
    "--font-sans": "var(--font-dashboard-sans), ui-sans-serif, system-ui, sans-serif",
    "--font-mono": "var(--font-dashboard-mono), ui-monospace, monospace",
} as React.CSSProperties;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);

    useEffect(() => {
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
            className={`${dashboardSans.variable} ${dashboardMono.variable} flex h-screen overflow-hidden bg-[#FAFAFA] font-sans text-zinc-900 antialiased`}
            style={fontVars}
        >
            <Sidebar collapsed={collapsed} onToggle={toggleCollapsed} />
            <MobileSidebar isOpen={mobileMenuOpen} onClose={closeMobile} />
            <CommandPalette />

            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                <TopNav onMenuClick={() => setMobileMenuOpen(true)} />
                <main className="flex-1 overflow-y-auto">
                    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                        <CurrencyPrompt />
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
