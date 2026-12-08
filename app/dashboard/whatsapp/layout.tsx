"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { PageHeader, RouteTabs, DLinkButton } from "@/components/dashboard/ui";
import { ChatBubbleLeftRightIcon, MegaphoneIcon } from "@heroicons/react/24/outline";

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
            <PageHeader
                title="WhatsApp commerce"
                description="Sell from your catalog in chat, follow up on carts and send campaigns to opted-in customers."
                actions={
                    <>
                        <DLinkButton href="/dashboard/whatsapp/conversations" variant="secondary" icon={ChatBubbleLeftRightIcon}>
                            Conversations
                        </DLinkButton>
                        <DLinkButton href="/dashboard/whatsapp/campaigns" icon={MegaphoneIcon}>
                            New campaign
                        </DLinkButton>
                    </>
                }
            />
            <RouteTabs tabs={TABS} />
            {children}
        </div>
    );
}
