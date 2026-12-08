"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { PageHeader, RouteTabs } from "@/components/dashboard/ui";

const TABS = [
    { href: "/dashboard/whatsapp", label: "Overview" },
    { href: "/dashboard/whatsapp/conversations", label: "Conversations" },
    { href: "/dashboard/whatsapp/campaigns", label: "Campaigns" },
    { href: "/dashboard/whatsapp/marketing", label: "Subscribers" },
    { href: "/dashboard/whatsapp/settings", label: "Settings" },
];

export default function WhatsAppLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname() || "";
    // The connect flow is a focused, full-page task with its own back link.
    if (pathname.startsWith("/dashboard/whatsapp/connect")) return <>{children}</>;

    return (
        <div>
            <PageHeader title="WhatsApp" description="Sell, chat and send campaigns to your customers on WhatsApp." />
            <RouteTabs tabs={TABS} />
            {children}
        </div>
    );
}
