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
    Toolbar,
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
    formatMoney,
} from "@/components/dashboard/ui";
import { ProductsTabs } from "@/components/dashboard/ProductsTabs";

type StockFilter = "all" | "in" | "low" | "out";

export default function ProductsPage() {
    const [products, setProducts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [stockFilter, setStockFilter] = useState<StockFilter>("all");
    const { showError, showSuccess } = useToast();
    const router = useRouter();

    const fetchProducts = async () => {
        try {
            setLoading(true);
            const data = await ecommerceApi.getProducts();
            setProducts(Array.isArray(data) ? data : data?.data || []);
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

    const getStockStatus = (quantity: number, alertLimit: number = 10): { label: string; tone: BadgeTone; key: StockFilter } => {
        if (quantity <= 0) return { label: "Out of stock", tone: "red", key: "out" };
        if (quantity <= alertLimit) return { label: "Low stock", tone: "amber", key: "low" };
        return { label: "In stock", tone: "green", key: "in" };
    };

    // The list endpoint returns flat rows (product_id, category_name, min_price, image_url…);
    // older shapes (id, category.name, productPrice, images[]) are still accepted.
    const rows = products.map((p) => ({
        raw: p,
        id: p.product_id ?? p.id,
        name: p.name,
        sku: p.sku,
        type: p.product_type ?? p.productType ?? "Simple",
        category: p.category_name ?? p.category?.name ?? null,
        image: p.image_url ?? p.images?.[0]?.url ?? p.images?.[0]?.image_url ?? null,
        minPrice: Number(p.min_price ?? p.productPrice ?? p.product_price ?? 0),
        maxPrice: Number(p.max_price ?? p.productPrice ?? p.product_price ?? 0),
        stock: Number(p.quantity_limit ?? p.stock?.quantity ?? 0),
        alert: p.stock_alert ?? p.stock?.alert_level ?? 10,
        status: p.status,
    }));

    const q = search.trim().toLowerCase();
    const filtered = rows.filter((p) => {
        if (stockFilter !== "all" && getStockStatus(p.stock, p.alert).key !== stockFilter) return false;
        if (!q) return true;
        return [p.name, p.sku, p.category].filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
    });

    return (
        <div>
            <PageHeader
                title="Products"
                description="Manage your catalog and how products are organised."
                actions={
                    <>
                        <DLinkButton href="/dashboard/products/import" variant="secondary" icon={CloudArrowUpIcon}>
                            Import
                        </DLinkButton>
                        <DLinkButton href="/dashboard/products/new" icon={PlusIcon}>
                            Add product
                        </DLinkButton>
                    </>
                }
            />
            <ProductsTabs />

            <Card className="overflow-hidden">
                <Toolbar>
                    <SearchInput value={search} onChange={setSearch} placeholder="Search by name, SKU or category…" className="sm:max-w-sm" />
                    <div className="flex items-center gap-2">
                        <Segmented<StockFilter>
                            value={stockFilter}
                            onChange={setStockFilter}
                            options={[
                                { value: "all", label: "All" },
                                { value: "in", label: "In stock" },
                                { value: "low", label: "Low" },
                                { value: "out", label: "Out" },
                            ]}
                        />
                        <DButton variant="ghost" onClick={fetchProducts} aria-label="Refresh" className="px-2">
                            <ArrowPathIcon className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                        </DButton>
                    </div>
                </Toolbar>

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
                        <THead columns={["Product", "Category", { label: "Price", align: "right" }, "Stock", "SKU", { label: "", align: "right" }]} />
                        <TBody>
                            {filtered.map((product) => {
                                const stock = getStockStatus(product.stock, product.alert);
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
                                                    <Link href={href} onClick={(e) => e.stopPropagation()} className="block truncate font-medium text-zinc-900 hover:text-blue-600">
                                                        {product.name}
                                                    </Link>
                                                    <p className="text-xs text-zinc-500">
                                                        {product.type}
                                                        {product.status === "Inactive" && " · Hidden"}
                                                    </p>
                                                </div>
                                            </div>
                                        </TD>
                                        <TD className="text-zinc-600">{product.category || <span className="text-zinc-400">Uncategorised</span>}</TD>
                                        <TD align="right" className="whitespace-nowrap font-medium tabular-nums text-zinc-900">
                                            {product.minPrice !== product.maxPrice
                                                ? `${formatMoney(product.minPrice)} – ${formatMoney(product.maxPrice)}`
                                                : formatMoney(product.minPrice)}
                                        </TD>
                                        <TD>
                                            <div className="flex items-center gap-2">
                                                <span className="tabular-nums text-zinc-700">{product.stock}</span>
                                                <Badge tone={stock.tone}>{stock.label}</Badge>
                                            </div>
                                        </TD>
                                        <TD className="font-mono text-xs text-zinc-500">{product.sku || "—"}</TD>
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
                        Showing {filtered.length} of {rows.length} products
                    </div>
                )}
            </Card>
        </div>
    );
}
