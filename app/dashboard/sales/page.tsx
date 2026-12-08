"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ecommerceApi, DashboardSummary, SalesSummary } from "@/services/ecommerceApi";
import {
    PageHeader,
    Card,
    SearchInput,
    DButton,
    Table,
    THead,
    TBody,
    TR,
    TD,
    TableSkeleton,
    EmptyState,
    Badge,
    StatCard,
    Trend,
    Segmented,
    Pagination,
    Mono,
    statusTone,
    humanize,
    useFormatMoney,
    formatRelativeDay,
} from "@/components/dashboard/ui";
import { useToast } from "@/hooks/useToast";
import { ArrowDownTrayIcon, ArrowPathIcon, ShoppingCartIcon, ComputerDesktopIcon, GlobeAltIcon } from "@heroicons/react/24/outline";

type StatusTab = "all" | "completed" | "pending" | "cancelled";
const PAGE_SIZE = 20;

/** A row from GET /sales (SaleService.getAllSales). */
interface SaleRow {
    sale_id: number;
    reference: string;
    customer_name: string | null;
    store_name: string | null;
    grand_total: string | number;
    status: string | null;
    payment_status: string | null;
    payment_type: string | null;
    note: string | null;
    created_at: string;
}

/** Online storefront orders are recorded as sales with an "Online order #…" note. */
const channelOf = (s: SaleRow) => (/^online order/i.test(s.note || "") ? "Online store" : "POS");

/** Sales without a customer come back as "Walk-in"; online ones are guest checkouts. */
const customerLabel = (s: SaleRow, channel: string) =>
    !s.customer_name || s.customer_name === "Walk-in" ? (channel === "POS" ? "Walk-in" : "Guest checkout") : s.customer_name;

const toCsv = (rows: SaleRow[]) => {
    const head = ["Order", "Date", "Customer", "Store", "Channel", "Payment", "Status", "Total"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = rows.map((s) =>
        [s.reference, new Date(s.created_at).toISOString(), s.customer_name, s.store_name, channelOf(s), s.payment_status, s.status, s.grand_total]
            .map(esc)
            .join(",")
    );
    return [head.join(","), ...lines].join("\n");
};

export default function OrdersPage() {
    const formatMoney = useFormatMoney();
    const { showError } = useToast();
    const [sales, setSales] = useState<SaleRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<StatusTab>("all");
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [total, setTotal] = useState<number | null>(null);
    const [counts, setCounts] = useState<SalesSummary | null>(null);
    const [money, setMoney] = useState<DashboardSummary | null>(null);
    const [summaryLoading, setSummaryLoading] = useState(true);

    // ⌘K "Search orders for …" lands here with ?q=
    useEffect(() => {
        const q = new URLSearchParams(window.location.search).get("q");
        if (q) {
            setSearch(q);
            setQuery(q);
        }
    }, []);

    const fetchSales = useCallback(async () => {
        try {
            setLoading(true);
            const res = await ecommerceApi.getSales({
                page,
                limit: PAGE_SIZE,
                sort: "newest",
                ...(tab !== "all" ? { status: tab } : {}),
                ...(query ? { search: query } : {}),
            });
            const list: SaleRow[] = Array.isArray(res) ? res : res?.data || [];
            setSales(list);
            setHasMore(list.length === PAGE_SIZE);
            // The API's total counts every sale, so it only applies to the unfiltered list.
            setTotal(tab === "all" && !query ? Number(res?.pagination?.total) || null : null);
        } catch (error) {
            console.error("Error fetching sales:", error);
            showError("Failed to load orders");
        } finally {
            setLoading(false);
        }
    }, [page, tab, query, showError]);

    useEffect(() => {
        fetchSales();
    }, [fetchSales]);

    useEffect(() => {
        Promise.allSettled([ecommerceApi.getSalesSummary(), ecommerceApi.getDashboardSummary()]).then(([c, m]) => {
            if (c.status === "fulfilled") setCounts(c.value);
            if (m.status === "fulfilled") setMoney(m.value);
            setSummaryLoading(false);
        });
    }, []);

    const changeTab = (t: StatusTab) => {
        setTab(t);
        setPage(1);
    };

    const exportCsv = () => {
        const blob = new Blob([toCsv(sales)], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `orders-page-${page}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const tabCount = (n?: number) => (typeof n === "number" ? ` (${n.toLocaleString()})` : "");
    const filtered = tab !== "all" || !!query;
    const totalPages = total ? Math.max(1, Math.ceil(total / PAGE_SIZE)) : page + (hasMore ? 1 : 0);

    return (
        <div className="space-y-6">
            <PageHeader
                title="Orders"
                description="Online checkouts and in-store POS sales in one queue."
                actions={
                    <>
                        <DButton variant="secondary" icon={ArrowDownTrayIcon} onClick={exportCsv} disabled={loading || sales.length === 0}>
                            Export CSV
                        </DButton>
                        <DButton variant="secondary" onClick={fetchSales} aria-label="Refresh" className="px-2.5">
                            <ArrowPathIcon className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                        </DButton>
                    </>
                }
                className=""
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatCard
                    label="Sales today"
                    value={money ? formatMoney(money.todaySales.value) : "—"}
                    hint={money ? <Trend value={money.todaySales.percentage_change} suffix="vs same day last month" /> : "Across every channel"}
                    loading={summaryLoading}
                />
                <StatCard
                    label="Pending orders"
                    value={counts ? counts.pending.count.toLocaleString() : "—"}
                    tone={counts && counts.pending.count > 0 ? "warning" : "default"}
                    badge={counts && counts.pending.currentMonth > 0 ? <Badge tone="amber">{counts.pending.currentMonth} this month</Badge> : undefined}
                    hint="Waiting for payment or confirmation"
                    loading={summaryLoading}
                />
                <StatCard
                    label="Completed this month"
                    value={counts ? counts.completed.currentMonth.toLocaleString() : "—"}
                    hint={counts ? <Trend value={counts.completed.percentageChange} /> : undefined}
                    loading={summaryLoading}
                />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Segmented<StatusTab>
                    value={tab}
                    onChange={changeTab}
                    options={[
                        { value: "all", label: `All orders${tabCount(counts?.totalSales.count)}` },
                        { value: "completed", label: `Completed${tabCount(counts?.completed.count)}` },
                        { value: "pending", label: `Pending${tabCount(counts?.pending.count)}` },
                        { value: "cancelled", label: `Cancelled${tabCount(counts?.cancelled.count)}` },
                    ]}
                />
                <SearchInput
                    value={search}
                    onChange={(v) => {
                        setSearch(v);
                        if (!v && query) {
                            setQuery("");
                            setPage(1);
                        }
                    }}
                    onSubmit={() => {
                        setQuery(search.trim());
                        setPage(1);
                    }}
                    placeholder="Filter by order number, press Enter"
                    className="sm:max-w-xs"
                />
            </div>

            <Card className="overflow-hidden">
                {loading ? (
                    <TableSkeleton rows={8} cols={6} />
                ) : sales.length === 0 ? (
                    <EmptyState
                        icon={ShoppingCartIcon}
                        title={filtered ? "No orders match" : "No orders yet"}
                        description={filtered ? "Try another tab or order number." : "Orders from your online store and POS will appear here."}
                        action={
                            filtered ? (
                                <DButton
                                    variant="secondary"
                                    onClick={() => {
                                        setSearch("");
                                        setQuery("");
                                        changeTab("all");
                                    }}
                                >
                                    Clear filters
                                </DButton>
                            ) : undefined
                        }
                    />
                ) : (
                    <Table>
                        <THead columns={["Order", "Date", "Customer", "Channel", "Payment", "Status", { label: "Total", align: "right" }]} />
                        <TBody>
                            {sales.map((s) => {
                                const channel = channelOf(s);
                                const ChannelIcon = channel === "POS" ? ComputerDesktopIcon : GlobeAltIcon;
                                return (
                                    <TR key={s.sale_id}>
                                        <TD>
                                            <Mono>#{s.reference || s.sale_id}</Mono>
                                        </TD>
                                        <TD className="whitespace-nowrap text-zinc-600">{formatRelativeDay(s.created_at)}</TD>
                                        <TD>
                                            <p className="font-medium text-zinc-900">{customerLabel(s, channel)}</p>
                                            {s.store_name && <p className="text-xs text-zinc-500">{s.store_name}</p>}
                                        </TD>
                                        <TD className="whitespace-nowrap text-zinc-600">
                                            <span className="inline-flex items-center gap-1.5">
                                                <ChannelIcon className="h-4 w-4 text-zinc-400" />
                                                {channel}
                                            </span>
                                        </TD>
                                        <TD>
                                            <Badge tone={statusTone(s.payment_status)} dot>
                                                {humanize(s.payment_status) || "Unpaid"}
                                            </Badge>
                                            {s.payment_type && <p className="mt-0.5 text-xs text-zinc-500">{s.payment_type}</p>}
                                        </TD>
                                        <TD>
                                            <Badge tone={statusTone(s.status)}>{humanize(s.status) || "Pending"}</Badge>
                                        </TD>
                                        <TD align="right" className="whitespace-nowrap font-medium tabular-nums text-zinc-900">
                                            {formatMoney(s.grand_total)}
                                        </TD>
                                    </TR>
                                );
                            })}
                        </TBody>
                    </Table>
                )}
                {!loading && sales.length > 0 && <Pagination page={page} totalPages={totalPages} onChange={setPage} total={total ?? undefined} />}
            </Card>
        </div>
    );
}
