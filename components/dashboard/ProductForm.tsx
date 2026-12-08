"use client";

import React, { useEffect, useState } from "react";
import { ecommerceApi, UploadedImage } from "@/services/ecommerceApi";
import { Card, CardHeader, CardBody, DButton, DLinkButton, Field, PageHeader, Segmented, inputClass, useBusinessCurrency } from "./ui";
import { currencyInfo } from "@/lib/currency";
import { ImageUploader } from "./ImageUploader";

/* ------------------------------------------------------------------ */
/* Option helpers: the backend names ids and labels differently per table */
/* ------------------------------------------------------------------ */

export interface Option {
    id: number;
    label: string;
}

const listOf = (res: any): any[] =>
    Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : Array.isArray(res?.data?.data) ? res.data.data : res?.categories || res?.brands || res?.units || [];

export const toCategoryOptions = (res: any): Option[] =>
    listOf(res).map((c) => ({ id: Number(c.category_id ?? c.id), label: c.category_name ?? c.name ?? "Untitled" })).filter((o) => o.id);
export const toBrandOptions = (res: any): Option[] =>
    listOf(res).map((b) => ({ id: Number(b.brand_id ?? b.id), label: b.name ?? b.brand_name ?? "Untitled" })).filter((o) => o.id);
export const toUnitOptions = (res: any): Option[] =>
    listOf(res)
        .map((u) => ({ id: Number(u.unit_id ?? u.id), label: `${u.name ?? u.actual_name ?? "Unit"}${u.short_name ? ` (${u.short_name})` : ""}` }))
        .filter((o) => o.id);

/* ------------------------------------------------------------------ */
/* Form values                                                          */
/* ------------------------------------------------------------------ */

export interface ProductFormValues {
    name: string;
    description: string;
    sku: string;
    category_id: string;
    brand_id: string;
    product_unit: string;
    quantityLimit: string;
    stockAlert: string;
    productCost: string;
    productPrice: string;
    status: "Active" | "Inactive";
    images: UploadedImage[];
}

export const EMPTY_PRODUCT: ProductFormValues = {
    name: "",
    description: "",
    sku: "",
    category_id: "",
    brand_id: "",
    product_unit: "",
    quantityLimit: "0",
    stockAlert: "10",
    productCost: "",
    productPrice: "",
    status: "Active",
    images: [],
};

/** Maps GET /products/:id (transformed product) to form values. */
export const productToFormValues = (p: any): ProductFormValues => {
    const images: UploadedImage[] = Array.isArray(p?.images) && p.images.length
        ? p.images.map((img: any) => ({ url: img.image_url ?? img.url, public_id: img.public_id ?? "" })).filter((i: UploadedImage) => i.url)
        : p?.image_url
          ? [{ url: p.image_url, public_id: "" }]
          : [];
    const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));
    return {
        name: str(p?.name),
        description: str(p?.description),
        sku: str(p?.sku),
        category_id: str(p?.category?.id ?? p?.category_id),
        brand_id: str(p?.brand?.id ?? p?.brand_id),
        product_unit: str(p?.unit?.id ?? p?.product_unit),
        quantityLimit: str(p?.stock?.quantity ?? p?.quantity_limit ?? 0),
        stockAlert: str(p?.stock?.alert_level ?? p?.stock_alert ?? 10),
        productCost: str(p?.pricing?.cost_price ?? p?.product_cost),
        productPrice: str(p?.pricing?.selling_price ?? p?.product_price),
        status: p?.status === "Inactive" ? "Inactive" : "Active",
        images,
    };
};

const generateSku = (name: string) => {
    const base = name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 12).toUpperCase() || "ITEM";
    return `${base}-${Date.now().toString(36).slice(-5).toUpperCase()}`;
};

/** Builds the backend payload. Variation products keep their own pricing (not editable here). */
export const formValuesToPayload = (v: ProductFormValues, { isVariation = false } = {}) => {
    const payload: Record<string, unknown> = {
        name: v.name.trim(),
        description: v.description.trim() || null,
        sku: v.sku.trim() || generateSku(v.name),
        category_id: Number(v.category_id),
        brand_id: Number(v.brand_id),
        product_unit: Number(v.product_unit),
        quantityLimit: Math.max(0, parseInt(v.quantityLimit || "0", 10) || 0),
        status: v.status,
    };
    if (!isVariation) {
        Object.assign(payload, {
            productType: "Simple",
            productCost: Number(v.productCost || 0),
            productPrice: Number(v.productPrice),
            stockAlert: Math.max(0, parseInt(v.stockAlert || "0", 10) || 0),
            tax: { type: "exclusive", amount: 0 },
        });
    }
    if (v.images.length) payload.images = v.images;
    return payload;
};

/* ------------------------------------------------------------------ */
/* Component                                                            */
/* ------------------------------------------------------------------ */

const selectCls = `${inputClass} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 20 20%22 fill=%22%23a1a1aa%22><path fill-rule=%22evenodd%22 d=%22M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z%22/></svg>')] bg-[length:1.25rem] bg-[right_0.5rem_center] bg-no-repeat pr-9`;

/** A price input prefixed with the merchant's currency symbol (none until they choose a currency). */
const Money: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => {
    const symbol = currencyInfo(useBusinessCurrency())?.symbol || "";
    const padding = symbol.length > 1 ? "pl-11" : symbol ? "pl-7" : "";
    return (
        <div className="relative">
            {symbol && (
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400">{symbol}</span>
            )}
            <input type="number" min="0" step="0.01" placeholder="0.00" {...props} className={`${inputClass} ${padding} tabular-nums`} />
        </div>
    );
};

const MissingOption: React.FC<{ what: string; href: string }> = ({ what, href }) => (
    <span>
        No {what} yet.{" "}
        <a href={href} className="font-medium text-blue-600 hover:text-blue-700">
            Create one
        </a>
    </span>
);

interface ProductFormProps {
    mode: "create" | "edit";
    initial?: ProductFormValues;
    isVariation?: boolean;
    submitting?: boolean;
    onSubmit: (payload: Record<string, unknown>) => void;
    onError: (message: string) => void;
    /** Extra buttons in the header (e.g. Delete on the edit page). */
    extraActions?: React.ReactNode;
}

export const ProductForm: React.FC<ProductFormProps> = ({ mode, initial = EMPTY_PRODUCT, isVariation = false, submitting, onSubmit, onError, extraActions }) => {
    const [v, setV] = useState<ProductFormValues>(initial);
    const [uploading, setUploading] = useState(false);
    const [categories, setCategories] = useState<Option[]>([]);
    const [brands, setBrands] = useState<Option[]>([]);
    const [units, setUnits] = useState<Option[]>([]);
    const [optionsLoaded, setOptionsLoaded] = useState(false);

    useEffect(() => {
        (async () => {
            const [cats, brs, unts] = await Promise.allSettled([ecommerceApi.getCategories(), ecommerceApi.getBrands(), ecommerceApi.getUnits()]);
            if (cats.status === "fulfilled") setCategories(toCategoryOptions(cats.value));
            if (brs.status === "fulfilled") setBrands(toBrandOptions(brs.value));
            if (unts.status === "fulfilled") setUnits(toUnitOptions(unts.value));
            setOptionsLoaded(true);
        })();
    }, []);

    const set = (key: keyof ProductFormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
        setV((prev) => ({ ...prev, [key]: e.target.value }));

    const margin = (() => {
        const cost = parseFloat(v.productCost);
        const price = parseFloat(v.productPrice);
        if (!cost || !price) return null;
        return Math.round(((price - cost) / price) * 100);
    })();

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (uploading) return onError("Please wait for the images to finish uploading.");
        if (!v.category_id || !v.brand_id || !v.product_unit) return onError("Choose a category, brand and unit.");
        if (!isVariation && !(parseFloat(v.productPrice) > 0)) return onError("Enter a selling price above 0.");
        onSubmit(formValuesToPayload(v, { isVariation }));
    };

    return (
        <form onSubmit={submit}>
            <PageHeader
                back={{ href: "/dashboard/products", label: "Products" }}
                title={mode === "create" ? "Add product" : v.name || "Edit product"}
                description={mode === "create" ? "Create a new item for your store and POS." : "Update this product's details, price, stock and images."}
                actions={
                    <>
                        {extraActions}
                        <DLinkButton href="/dashboard/products" variant="secondary">
                            Cancel
                        </DLinkButton>
                        <DButton type="submit" loading={submitting} disabled={uploading}>
                            {mode === "create" ? "Save product" : "Save changes"}
                        </DButton>
                    </>
                }
            />

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
                <div className="space-y-6 lg:col-span-2">
                    <Card>
                        <CardHeader title="Details" />
                        <CardBody className="space-y-4">
                            <Field label="Product name" required>
                                <input value={v.name} onChange={set("name")} placeholder="e.g. Premium cotton T-shirt" className={inputClass} required />
                            </Field>
                            <Field label="Description">
                                <textarea
                                    value={v.description}
                                    onChange={set("description")}
                                    rows={5}
                                    placeholder="Tell shoppers what makes this product great…"
                                    className={`${inputClass} h-auto py-2`}
                                />
                            </Field>
                        </CardBody>
                    </Card>

                    <Card>
                        <CardHeader title="Images" description="The first image is the main one shown in your store." />
                        <CardBody>
                            <ImageUploader
                                value={v.images}
                                onChange={(images) => setV((prev) => ({ ...prev, images }))}
                                onError={onError}
                                onUploadingChange={setUploading}
                            />
                        </CardBody>
                    </Card>

                    <Card>
                        <CardHeader title="Pricing" />
                        {isVariation ? (
                            <CardBody>
                                <p className="text-sm text-zinc-500">This product has variations, so each variation keeps its own price. Edit those in the POS app.</p>
                            </CardBody>
                        ) : (
                            <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <Field label="Cost price">
                                    <Money value={v.productCost} onChange={set("productCost")} />
                                </Field>
                                <Field label="Selling price" required hint={margin !== null ? `Margin ${margin}%` : undefined}>
                                    <Money value={v.productPrice} onChange={set("productPrice")} required />
                                </Field>
                            </CardBody>
                        )}
                    </Card>
                </div>

                <div className="space-y-6">
                    <Card>
                        <CardHeader title="Status" />
                        <CardBody>
                            <Segmented<"Active" | "Inactive">
                                value={v.status}
                                onChange={(status) => setV((prev) => ({ ...prev, status }))}
                                options={[
                                    { value: "Active", label: "Active" },
                                    { value: "Inactive", label: "Hidden" },
                                ]}
                            />
                            <p className="mt-2 text-xs text-zinc-500">{v.status === "Active" ? "Shoppers can see and buy this product." : "Hidden from shoppers."}</p>
                        </CardBody>
                    </Card>

                    <Card>
                        <CardHeader title="Organisation" />
                        <CardBody className="space-y-4">
                            <Field label="Category" required hint={optionsLoaded && !categories.length ? <MissingOption what="categories" href="/dashboard/products/categories" /> : undefined}>
                                <select value={v.category_id} onChange={set("category_id")} className={selectCls} required>
                                    <option value="">Choose a category</option>
                                    {categories.map((o) => (
                                        <option key={o.id} value={o.id}>
                                            {o.label}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Brand" required hint={optionsLoaded && !brands.length ? <MissingOption what="brands" href="/dashboard/products/brands" /> : undefined}>
                                <select value={v.brand_id} onChange={set("brand_id")} className={selectCls} required>
                                    <option value="">Choose a brand</option>
                                    {brands.map((o) => (
                                        <option key={o.id} value={o.id}>
                                            {o.label}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Unit" required hint={optionsLoaded && !units.length ? <MissingOption what="units" href="/dashboard/products/units" /> : undefined}>
                                <select value={v.product_unit} onChange={set("product_unit")} className={selectCls} required>
                                    <option value="">Choose a unit</option>
                                    {units.map((o) => (
                                        <option key={o.id} value={o.id}>
                                            {o.label}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                        </CardBody>
                    </Card>

                    <Card>
                        <CardHeader title="Inventory" />
                        <CardBody className="space-y-4">
                            <Field label="SKU" hint={mode === "create" ? "Leave empty to generate one." : undefined}>
                                <input value={v.sku} onChange={set("sku")} placeholder="e.g. TSHIRT-001" className={`${inputClass} font-mono uppercase`} />
                            </Field>
                            <div className="grid grid-cols-2 gap-4">
                                <Field label="In stock">
                                    <input type="number" min="0" value={v.quantityLimit} onChange={set("quantityLimit")} className={`${inputClass} tabular-nums`} />
                                </Field>
                                {!isVariation && (
                                    <Field label="Low stock at">
                                        <input type="number" min="0" value={v.stockAlert} onChange={set("stockAlert")} className={`${inputClass} tabular-nums`} />
                                    </Field>
                                )}
                            </div>
                        </CardBody>
                    </Card>
                </div>
            </div>
        </form>
    );
};
