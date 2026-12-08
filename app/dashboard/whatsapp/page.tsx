"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useWhatsAppOverview, useCampaigns } from "@/hooks/useWhatsApp";
import type { MarketingCampaign, SessionStep } from "@/types/whatsapp";
import {
    Badge,
    Card,
    CardHeader,
    DLinkButton,
    EmptyState,
    StatCard,
    Table,
    TableSkeleton,
    TBody,
    TD,
    THead,
    TR,
    btnClass,
    useFormatMoney,
    formatDate,
    humanize,
    statusTone,
    timeAgo,
} from "@/components/dashboard/ui";
import { ChatBubbleLeftRightIcon, MegaphoneIcon, PlusIcon } from "@heroicons/react/24/outline";

/** Where a shopper is in the WhatsApp ordering flow, in plain words. */
const STEP_LABEL: Record<SessionStep, string> = {
    WELCOME: "Just said hello",
    SELECT_STORE: "Choosing a store",
    SELECT_CATEGORY: "Browsing categories",
    SELECT_PRODUCT: "Browsing products",
    SELECT_QTY: "Choosing quantity",
    REVIEW_CART: "Reviewing cart",
    SELECT_FULFILLMENT: "Choosing delivery or pickup",
    COLLECT_ADDRESS: "Sharing delivery address",
    PAYMENT_LINK_SENT: "Payment link sent",
    CONFIRMED: "Order confirmed",
    CLOSED: "Chat closed",
};

const PAYMENT_LABEL: Record<string, string> = { unpaid: "Unpaid", awaiting_payment: "Awaiting payment", paid: "Paid" };

const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—");

export default function WhatsAppOverviewPage() {
    const formatMoney = useFormatMoney();
    const { user } = useAuth();
    const businessId = user?.business_id || 0;
    const { data: overview, isLoading, error } = useWhatsAppOverview(businessId);
    const { data: campaignsData, isLoading: campaignsLoading } = useCampaigns(businessId, { page: 1, limit: 5 });

    if (!businessId) {
        return (
            <Card>
                <EmptyState icon={ChatBubbleLeftRightIcon} title="Set up your business first" description="WhatsApp commerce needs a business on your account." />
            </Card>
        );
    }

    if (error) {
        return (
            <div className="rounded-xl border border-red-200 bg-[#FEE2E2] p-4 text-sm text-[#991B1B]">
                Failed to load your WhatsApp overview. Please refresh to try again.
            </div>
        );
    }

    const stats = overview?.stats || { active_sessions: 0, sessions_today: 0, sales_today: 0, revenue_today: 0 };
    const connected = !!overview?.is_connected;
    const chats = overview?.recent_conversations || [];
    const openChats = chats.filter((c) => c.step !== "CLOSED" && c.payment_status !== "paid");
    const campaigns: MarketingCampaign[] = (campaignsData as any)?.campaigns || (campaignsData as any)?.items || [];

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <StatCard
                    label="WhatsApp Business"
                    loading={isLoading}
                    badge={
                        isLoading ? undefined : connected ? (
                            <Badge tone="green" dot>
                                Connected
                            </Badge>
                        ) : (
                            <Badge tone="neutral">Not connected</Badge>
                        )
                    }
                    value={
                        connected ? (
                            <span className="text-xl">{overview?.connected_number?.display_phone || "Connected"}</span>
                        ) : (
                            <Link href="/dashboard/whatsapp/connect" className={btnClass("primary", "mt-1 text-sm tracking-normal")}>
                                <PlusIcon className="h-4 w-4" />
                                Connect a number
                            </Link>
                        )
                    }
                    hint={connected ? `${stats.active_sessions.toLocaleString()} active chats right now` : "Link your WhatsApp Business account to sell in chat"}
                />
                <StatCard
                    label="Chat revenue today"
                    value={formatMoney(stats.revenue_today)}
                    hint={<span className="text-[#15803D]">{stats.sales_today.toLocaleString()} paid checkouts today</span>}
                    loading={isLoading}
                />
                <StatCard
                    label="Chats today"
                    value={stats.sessions_today.toLocaleString()}
                    hint={`${openChats.length} open in the latest chats`}
                    loading={isLoading}
                />
            </div>

            <Card className="overflow-hidden">
                <CardHeader
                    title="Active chat orders"
                    description="Shoppers ordering in WhatsApp right now"
                    actions={<span className="text-xs font-medium text-zinc-500">{openChats.length} open</span>}
                    divider={false}
                />
                {isLoading ? (
                    <TableSkeleton rows={3} cols={3} />
                ) : chats.length === 0 ? (
                    <EmptyState
                        icon={ChatBubbleLeftRightIcon}
                        title="No chats yet"
                        description={connected ? "When shoppers message your number, their carts show up here." : "Connect a number to start taking orders in chat."}
                    />
                ) : (
                    <ul className="divide-y divide-zinc-100 px-5 pb-2">
                        {chats.map((c) => (
                            <li key={c.session_id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="min-w-0">
                                    <p className="flex items-baseline gap-2">
                                        <span className="font-mono text-sm font-medium text-zinc-900">{c.from_phone}</span>
                                        <span className="text-xs text-zinc-500">{timeAgo(c.updated_at)}</span>
                                    </p>
                                    <p className="mt-0.5 text-[13px] text-zinc-600">
                                        {STEP_LABEL[c.step] || humanize(c.step)}
                                        {c.cart_total > 0 && <> · Cart {formatMoney(c.cart_total)}</>}
                                        {c.store_name && <> · {c.store_name}</>}
                                    </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                    <Badge tone={statusTone(c.payment_status)} dot>
                                        {PAYMENT_LABEL[c.payment_status] || humanize(c.payment_status)}
                                    </Badge>
                                    <Link
                                        href={`/dashboard/whatsapp/conversations?session=${c.session_id}`}
                                        className={btnClass(c.payment_status === "awaiting_payment" ? "primary" : "secondary", "px-3 py-1.5 text-xs")}
                                    >
                                        {c.payment_status === "awaiting_payment" ? "Follow up" : "Open chat"}
                                    </Link>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            <Card className="overflow-hidden">
                <CardHeader
                    title="Recent campaigns"
                    description="Broadcasts to opted-in subscribers"
                    actions={
                        <Link href="/dashboard/whatsapp/campaigns" className="text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8]">
                            View all
                        </Link>
                    }
                />
                {campaignsLoading ? (
                    <TableSkeleton rows={3} cols={4} />
                ) : campaigns.length === 0 ? (
                    <EmptyState
                        icon={MegaphoneIcon}
                        title="No campaigns yet"
                        description="Send a template message to everyone who opted in."
                        action={
                            <DLinkButton href="/dashboard/whatsapp/campaigns" icon={PlusIcon}>
                                New campaign
                            </DLinkButton>
                        }
                    />
                ) : (
                    <Table>
                        <THead
                            columns={[
                                "Campaign",
                                "Status",
                                { label: "Delivered", align: "right" },
                                { label: "Read rate", align: "right" },
                            ]}
                        />
                        <TBody>
                            {campaigns.map((c) => (
                                <TR key={c.id}>
                                    <TD>
                                        <p className="font-medium text-zinc-900">{c.name}</p>
                                        <p className="text-xs text-zinc-500">
                                            {(c.target_count || 0).toLocaleString()} recipients ·{" "}
                                            {c.completed_at
                                                ? `Sent ${formatDate(c.completed_at)}`
                                                : c.scheduled_at
                                                  ? `Scheduled ${formatDate(c.scheduled_at, true)}`
                                                  : `Created ${formatDate(c.created_at)}`}
                                        </p>
                                    </TD>
                                    <TD>
                                        <Badge tone={statusTone(c.status)}>{humanize(c.status)}</Badge>
                                    </TD>
                                    <TD align="right" className="tabular-nums">
                                        {(c.delivered_count || 0).toLocaleString()}
                                    </TD>
                                    <TD align="right" className="tabular-nums font-medium text-zinc-900">
                                        {pct(c.read_count || 0, c.delivered_count || c.sent_count || 0)}
                                    </TD>
                                </TR>
                            ))}
                        </TBody>
                    </Table>
                )}
            </Card>
        </div>
    );
}
