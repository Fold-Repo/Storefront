"use client";

import React from "react";
import { DashboardChrome } from "@/components/dashboard/DashboardChrome";
import { CurrencyPrompt } from "@/components/dashboard/CurrencyPicker";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <DashboardChrome>
            <CurrencyPrompt />
            {children}
        </DashboardChrome>
    );
}
