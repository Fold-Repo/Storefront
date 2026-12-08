"use client";

import React, { useState, useEffect } from "react";
import { ecommerceApi } from "@/services/ecommerceApi";
import { useToast } from "@/hooks/useToast";
import { PlusIcon, ArrowPathIcon, TrashIcon, ArchiveBoxIcon, CloudArrowUpIcon, PencilSquareIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    PageHeader,
    Card,
    SearchInput,
    DButton,
    DLinkButton,
    Table,
    THead,
    TBody,
    TR,
    TD,
    TableSkeleton,
    EmptyState,
    Badge,
    BadgeTone,
    Segmented,
    StatCard,
    Mono,
    useFormatMoney,
} from "@/components/dashboard/ui";
import { ProductsTabs } from "@/components/dashboard/ProductsTabs";

type StockFilter = "all" | "low" | "out";
/** The list API's largest page; the stat cards are worked out from this list. */
const LIST_LIMIT = 200;

const stockState = (quantity: number, alertLimit: number): { label: string; tone: BadgeTone; key: "in" | "low" | "out" } => {
    if (quantity <= 0) return { label: "Out of stock", tone: "red", key: "out" };
    if (quantity <= alertLimit) return { label: "Low stock", tone: "amber", key: "low" };
    return { label: "Active", tone: "green", key: "in" };
};

export default function ProductsPage() {
    const formatMoney = useFormatMoney();
    const [products, setProducts] = useState<any[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [stockFilter, setStockFilter] = useState<StockFilter>("all");
    const { showError, showSuccess } = useToast();
    const router = useRouter();

    // ⌘K "Search products for …" lands here with ?q=; Home's low-stock alert with ?stock=low
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const q = params.get("q");
        if (q) setSearch(q);
        const stock = params.get("stock");
        if (stock === "low" || stock === "out") setStockFilter(stock);
    }, []);

    const fetchProducts = async () => {
        try {
            setLoading(true);
            const data = await ecommerceApi.getProducts({ page: 1, limit: LIST_LIMIT });
            const list = Array.isArray(data) ? data : data?.data || [];
            setProducts(list);
            setTotal(Number(data?.pagination?.total ?? data?.total ?? list.length) || list.length);
        } catch (error) {
            console.error("Error fetching products:", error);
            showError("Failed to load products");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProducts();
    }, []);

    const handleDelete = async (id: number) => {
        if (!confirm("Are you sure you want to delete this product?")) return;
        try {
            await ecommerceApi.deleteProduct(id);
            showSuccess("Product deleted successfully");
            fetchProducts();
        } catch (error) {
            showError("Failed to delete product");
        }
    };

    // The list endpoint returns flat rows (product_id, category_name, min_price, image_url…);
    // older shapes (id, category.name, productPrice, images[]) are still accepted.
    const rows = products.map((p) => {
        const stock = Number(p.quantity_limit ?? p.stock?.quantity ?? 0);
        const alert = Number(p.stock_alert ?? p.stock?.alert_level ?? 5);
        return {
            id: p.product_id ?? p.id,
            name: p.name,
            sku: p.sku,
            type: p.product_type ?? p.productType ?? "Simple",
            category: p.category_name ?? p.category?.name ?? null,
            image: p.image_url ?? p.images?.[0]?.url ?? p.images?.[0]?.image_url ?? null,
            minPrice: Number(p.min_price ?? p.productPrice ?? p.product_price ?? 0),
            maxPrice: Number(p.max_price ?? p.productPrice ?? p.product_price ?? 0),
            stock,
            alert,
            hidden: String(p.status || "").toLowerCase() === "inactive",
            state: stockState(stock, alert),
        };
    });

    const activeCount = rows.filter((r) => !r.hidden).length;
    const lowCount = rows.filter((r) => r.state.key === "low").length;
    const outCount = rows.filter((r) => r.state.key === "out").length;
    const inventoryValue = rows.reduce((sum, r) => sum + Math.max(r.stock, 0) * r.minPrice, 0);
    const partial = total > rows.length;

    const q = search.trim().toLowerCase();
    const filtered = rows.filter((p) => {
        if (stockFilter !== "all" && p.state.key !== stockFilter) return false;
        if (!q) return true;
        return [p.name, p.sku, p.category].filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
    });

    return (
        <div className="space-y-6">
            <PageHeader
                title="Products and inventory"
                description="Track stock across your online store and POS."
                actions={
                    <>
                        <DLinkButton href="/dashboard/products/import" variant="secondary" icon={CloudArrowUpIcon}>
                            Import CSV
                        </DLinkButton>
                        <DLinkButton href="/dashboard/products/new" icon={PlusIcon}>
                            Add product
                        </DLinkButton>
                    </>
                }
                className=""
            />
            <ProductsTabs className="" />

            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                <StatCard
                    label="Active products"
                    value={activeCount.toLocaleString()}
                    hint={rows.length - activeCount > 0 ? `${rows.length - activeCount} hidden from your store` : "All visible in your store"}
                    loading={loading}
                />
                <StatCard
                    label="Low stock"
                    value={lowCount.toLocaleString()}
                    tone={lowCount > 0 ? "warning" : "default"}
                    hint="At or under their low-stock level"
                    loading={loading}
                />
                <StatCard
                    label="Out of stock"
                    value={outCount.toLocaleString()}
                    tone={outCount > 0 ? "danger" : "default"}
                    hint="Shoppers can't buy these"
                    loading={loading}
                />
                <StatCard
                    label="Inventory value"
                    value={formatMoney(inventoryValue)}
                    hint={partial ? `Retail value of the first ${rows.length} products` : "Retail value of stock on hand"}
                    loading={loading}
                />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Segmented<StockFilter>
                    value={stockFilter}
                    onChange={setStockFilter}
                    options={[
                        { value: "all", label: "All products" },
                        { value: "low", label: `Low stock${lowCount ? ` (${lowCount})` : ""}` },
                        { value: "out", label: `Out of stock${outCount ? ` (${outCount})` : ""}` },
                    ]}
                />
                <div className="flex items-center gap-2">
                    <SearchInput value={search} onChange={setSearch} placeholder="Filter by product or SKU…" className="sm:w-72" />
                    <DButton variant="secondary" onClick={fetchProducts} aria-label="Refresh" className="px-2.5">
                        <ArrowPathIcon className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                    </DButton>
                </div>
            </div>

            <Card className="overflow-hidden">
                {loading ? (
                    <TableSkeleton rows={6} cols={5} />
                ) : filtered.length === 0 ? (
                    products.length === 0 ? (
                        <EmptyState
                            icon={ArchiveBoxIcon}
                            title="Add your first product"
                            description="Products you add here appear in your store and POS."
                            action={
                                <div className="flex gap-2">
                                    <DLinkButton href="/dashboard/products/import" variant="secondary" icon={CloudArrowUpIcon}>
                                        Import CSV
                                    </DLinkButton>
                                    <DLinkButton href="/dashboard/products/new" icon={PlusIcon}>
                                        Add product
                                    </DLinkButton>
                                </div>
                            }
                        />
                    ) : (
                        <EmptyState
                            icon={ArchiveBoxIcon}
                            title="No products match"
                            description="Try a different search or stock filter."
                            action={
                                <DButton
                                    variant="secondary"
                                    onClick={() => {
                                        setSearch("");
                                        setStockFilter("all");
                                    }}
                                >
                                    Clear filters
                                </DButton>
                            }
                        />
                    )
                ) : (
                    <Table>
                        <THead
                            columns={[
                                "Product",
                                "SKU",
                                "Status",
                                { label: "Stock", align: "right" },
                                { label: "Price", align: "right" },
                                { label: "", align: "right" },
                            ]}
                        />
                        <TBody>
                            {filtered.map((product) => {
                                const href = `/dashboard/products/${product.id}`;
                                return (
                                    <TR key={product.id} className="cursor-pointer" onClick={() => router.push(href)}>
                                        <TD>
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
                                                    {product.image ? (
                                                        // eslint-disable-next-line @next/next/no-img-element
                                                        <img src={product.image} alt="" className="h-full w-full object-cover" />
                                                    ) : (
                                                        <ArchiveBoxIcon className="h-5 w-5 text-zinc-300" />
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <Link
                                                        href={href}
                                                        onClick={(e) => e.stopPropagation()}
                                                        className="block truncate font-medium text-zinc-900 hover:text-[#2563EB]"
                                                    >
                                                        {product.name}
                                                    </Link>
                                                    <p className="truncate text-xs text-zinc-500">
                                                        {product.category || "Uncategorised"}
                                                        {product.type === "Variation" && " · Variants"}
                                                    </p>
                                                </div>
                                            </div>
                                        </TD>
                                        <TD>{product.sku ? <Mono className="text-zinc-600">{product.sku}</Mono> : <span className="text-zinc-400">—</span>}</TD>
                                        <TD>
                                            {product.hidden ? (
                                                <Badge tone="neutral" dot>
                                                    Hidden
                                                </Badge>
                                            ) : (
                                                <Badge tone={product.state.tone} dot>
                                                    {product.state.label}
                                                </Badge>
                                            )}
                                        </TD>
                                        <TD align="right" className="tabular-nums text-zinc-700">
                                            {product.stock}
                                        </TD>
                                        <TD align="right" className="whitespace-nowrap font-medium tabular-nums text-zinc-900">
                                            {product.minPrice !== product.maxPrice
                                                ? `${formatMoney(product.minPrice)} – ${formatMoney(product.maxPrice)}`
                                                : formatMoney(product.minPrice)}
                                        </TD>
                                        <TD align="right">
                                            <div className="flex justify-end gap-1">
                                                <Link
                                                    href={href}
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                                                    aria-label={`Edit ${product.name}`}
                                                    title="Edit"
                                                >
                                                    <PencilSquareIcon className="h-4 w-4" />
                                                </Link>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleDelete(product.id);
                                                    }}
                                                    className="rounded-lg p-2 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                                                    aria-label={`Delete ${product.name}`}
                                                    title="Delete"
                                                >
                                                    <TrashIcon className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </TD>
                                    </TR>
                                );
                            })}
                        </TBody>
                    </Table>
                )}
                {!loading && filtered.length > 0 && (
                    <div className="border-t border-zinc-100 px-4 py-3 text-sm text-zinc-500">
                        Showing {filtered.length} of {total.toLocaleString()} products
                        {partial && " (the first 200 are loaded; search narrows them)"}
                    </div>
                )}
            </Card>
        </div>
    );
}
