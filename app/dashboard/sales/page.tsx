"use client";

import React, { useState, useEffect } from "react";
import { ecommerceApi } from "@/services/ecommerceApi";
import PopupModal from "@/components/ui/PopupModal";
import {
    PageHeader,
    Card,
    Toolbar,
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
    Field,
    statusTone,
    selectClass,
    inputClass,
    formatMoney,
    formatDate,
} from "@/components/dashboard/ui";
import { useToast } from "@/hooks/useToast";
import {
    FunnelIcon,
    ArrowPathIcon,
    TruckIcon,
    ShoppingCartIcon,
} from "@heroicons/react/24/outline";

export default function SalesPage() {
    const [sales, setSales] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const { showError, showSuccess } = useToast();

    // Logistics Modal State
    const [isLogisticsModalOpen, setIsLogisticsModalOpen] = useState(false);
    const [selectedSale, setSelectedSale] = useState<any>(null);
    const [logisticsData, setLogisticsData] = useState({ courier: "", tracking_number: "" });
    const [savingLogistics, setSavingLogistics] = useState(false);

    const fetchSales = async () => {
        try {
            setLoading(true);
            const data = await ecommerceApi.getSales();
            setSales(Array.isArray(data) ? data : data?.data || []);
        } catch (error) {
            console.error("Error fetching sales:", error);
            showError("Failed to load sales orders");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSales();
    }, []);

    const handleUpdateLogistics = (sale: any) => {
        setSelectedSale(sale);
        setLogisticsData({
            courier: sale.courier || "",
            tracking_number: sale.tracking_number || ""
        });
        setIsLogisticsModalOpen(true);
    };

    const saveLogistics = async () => {
        if (!selectedSale) return;
        try {
            setSavingLogistics(true);
            await ecommerceApi.updateShippingDetails(selectedSale.id, logisticsData);
            showSuccess("Logistics updated successfully");
            setIsLogisticsModalOpen(false);
            fetchSales();
        } catch (error) {
            showError("Failed to update logistics");
        } finally {
            setSavingLogistics(false);
        }
    };

    const statuses = Array.from(new Set(sales.map((s) => String(s.status || "Pending")))).sort();
    const q = search.trim().toLowerCase();
    const filtered = sales.filter((sale) => {
        if (statusFilter !== "all" && String(sale.status || "Pending") !== statusFilter) return false;
        if (!q) return true;
        return [sale.id, sale.invoice_no, sale.customer?.name, sale.customer?.email, sale.courier, sale.tracking_number]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q));
    });

    return (
        <div>
            <PageHeader
                title="Orders"
                description="Track orders from your store and add shipping details."
                actions={
                    <DButton variant="secondary" icon={ArrowPathIcon} onClick={fetchSales} disabled={loading}>
                        Refresh
                    </DButton>
                }
            />

            <Card className="overflow-hidden">
                <Toolbar>
                    <SearchInput value={search} onChange={setSearch} placeholder="Search by order, customer or tracking…" className="sm:max-w-sm" />
                    <div className="flex items-center gap-2">
                        <FunnelIcon className="h-4 w-4 text-zinc-400" />
                        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectClass} aria-label="Filter by status">
                            <option value="all">All statuses</option>
                            {statuses.map((s) => (
                                <option key={s} value={s}>
                                    {s}
                                </option>
                            ))}
                        </select>
                    </div>
                </Toolbar>

                {loading ? (
                    <TableSkeleton rows={6} cols={6} />
                ) : filtered.length === 0 ? (
                    <EmptyState
                        icon={ShoppingCartIcon}
                        title={sales.length === 0 ? "No orders yet" : "No orders match your search"}
                        description={sales.length === 0 ? "When shoppers buy from your store, their orders will appear here." : "Try a different search or status."}
                        action={
                            sales.length > 0 ? (
                                <DButton
                                    variant="secondary"
                                    onClick={() => {
                                        setSearch("");
                                        setStatusFilter("all");
                                    }}
                                >
                                    Clear filters
                                </DButton>
                            ) : undefined
                        }
                    />
                ) : (
                    <Table>
                        <THead columns={["Order", "Date", "Customer", { label: "Total", align: "right" }, "Shipping", "Status", { label: "", align: "right" }]} />
                        <TBody>
                            {filtered.map((sale) => (
                                <TR key={sale.id ?? sale.invoice_no}>
                                    <TD className="font-mono text-xs text-zinc-500">#{sale.invoice_no || sale.id}</TD>
                                    <TD className="whitespace-nowrap">{formatDate(sale.created_at || sale.transaction_date)}</TD>
                                    <TD>
                                        <p className="font-medium text-zinc-900">{sale.customer?.name || "Guest"}</p>
                                        <p className="text-xs text-zinc-500">{sale.customer?.email || "No email"}</p>
                                    </TD>
                                    <TD align="right" className="font-medium tabular-nums text-zinc-900">
                                        {formatMoney(sale.final_total)}
                                    </TD>
                                    <TD>
                                        {sale.courier ? (
                                            <div>
                                                <p className="text-zinc-900">{sale.courier}</p>
                                                <p className="font-mono text-xs text-zinc-500">{sale.tracking_number}</p>
                                            </div>
                                        ) : (
                                            <span className="text-zinc-400">Not shipped</span>
                                        )}
                                    </TD>
                                    <TD>
                                        <Badge tone={statusTone(sale.status)}>{sale.status || "Pending"}</Badge>
                                    </TD>
                                    <TD align="right">
                                        <DButton variant="ghost" icon={TruckIcon} onClick={() => handleUpdateLogistics(sale)} className="px-2.5 py-1.5">
                                            {sale.courier ? "Edit shipping" : "Add shipping"}
                                        </DButton>
                                    </TD>
                                </TR>
                            ))}
                        </TBody>
                    </Table>
                )}
                {!loading && filtered.length > 0 && (
                    <div className="border-t border-zinc-100 px-4 py-3 text-sm text-zinc-500">
                        Showing {filtered.length} of {sales.length} orders
                    </div>
                )}
            </Card>

            {/* Logistics Modal */}
            <PopupModal
                isOpen={isLogisticsModalOpen}
                onClose={() => setIsLogisticsModalOpen(false)}
                title="Shipping details"
                description={`Order #${selectedSale?.invoice_no || selectedSale?.id}`}
                icon={<TruckIcon className="w-5 h-5 text-blue-600" />}
                footer={
                    <div className="flex w-full items-center justify-end gap-2">
                        <DButton variant="secondary" onClick={() => setIsLogisticsModalOpen(false)}>
                            Cancel
                        </DButton>
                        <DButton onClick={saveLogistics} loading={savingLogistics}>
                            Save shipping details
                        </DButton>
                    </div>
                }
            >
                <div className="space-y-4 p-6">
                    <Field label="Courier">
                        <input
                            name="courier"
                            placeholder="e.g. DHL, GIG Logistics"
                            value={logisticsData.courier}
                            onChange={(e) => setLogisticsData((prev) => ({ ...prev, courier: e.target.value }))}
                            className={inputClass}
                        />
                    </Field>
                    <Field label="Tracking number">
                        <input
                            name="tracking_number"
                            placeholder="e.g. TRK-92837482"
                            value={logisticsData.tracking_number}
                            onChange={(e) => setLogisticsData((prev) => ({ ...prev, tracking_number: e.target.value }))}
                            className={inputClass}
                        />
                    </Field>
                </div>
            </PopupModal>
        </div>
    );
}
