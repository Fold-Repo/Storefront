"use client";

import React, { useState, useEffect } from "react";
import { ecommerceApi } from "@/services/ecommerceApi";
import { useToast } from "@/hooks/useToast";
import { PhotoIcon } from "@heroicons/react/24/outline";
import { PageHeader, Card, CardHeader, CardBody, DButton, DLinkButton, Field, inputClass } from "@/components/dashboard/ui";
import { useRouter } from "next/navigation";

const selectCls = `${inputClass} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 20 20%22 fill=%22%23a1a1aa%22><path fill-rule=%22evenodd%22 d=%22M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z%22/></svg>')] bg-[length:1.25rem] bg-[right_0.5rem_center] bg-no-repeat pr-9`;

const Money: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => (
    <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400">₦</span>
        <input type="number" min="0" step="0.01" placeholder="0.00" {...props} className={`${inputClass} pl-7 tabular-nums`} />
    </div>
);

export default function NewProductPage() {
    const router = useRouter();
    const { showError, showSuccess } = useToast();
    const [loading, setLoading] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        name: "",
        sku: "",
        category_id: "",
        brand_id: "",
        unit_id: "",
        product_description: "",
        alert_quantity: "10",
        single_dpp: "", // Purchase Price (Excl. Tax)
        single_dpp_inc_tax: "", // Purchase Price (Incl. Tax)
        profit_percent: "25",
        single_dsp: "", // Selling Price (Excl. Tax)
        single_dsp_inc_tax: "", // Selling Price (Incl. Tax)
        image: null as File | null,
    });

    // Options State
    const [categories, setCategories] = useState<any[]>([]);
    const [brands, setBrands] = useState<any[]>([]);
    const [units, setUnits] = useState<any[]>([]);

    useEffect(() => {
        const fetchOptions = async () => {
            try {
                const [cats, brs, unts] = await Promise.all([
                    ecommerceApi.getCategories(),
                    ecommerceApi.getBrands(),
                    ecommerceApi.getUnits()
                ]);
                
                // Handle different response formats for categories
                if (Array.isArray(cats)) {
                    setCategories(cats);
                } else if (cats?.data && Array.isArray(cats.data)) {
                    setCategories(cats.data);
                } else if (cats?.categories && Array.isArray(cats.categories)) {
                    setCategories(cats.categories);
                } else {
                    setCategories([]);
                }
                
                // Handle different response formats for brands
                if (Array.isArray(brs)) {
                    setBrands(brs);
                } else if (brs?.data && Array.isArray(brs.data)) {
                    setBrands(brs.data);
                } else if (brs?.brands && Array.isArray(brs.brands)) {
                    setBrands(brs.brands);
                } else {
                    setBrands([]);
                }
                
                // Handle different response formats for units
                if (Array.isArray(unts)) {
                    setUnits(unts);
                } else if (unts?.data && Array.isArray(unts.data)) {
                    setUnits(unts.data);
                } else if (unts?.units && Array.isArray(unts.units)) {
                    setUnits(unts.units);
                } else {
                    setUnits([]);
                }
            } catch (error: any) {
                console.error("Error fetching options:", error);
                // Set empty arrays on error (API might not be implemented yet)
                setCategories([]);
                setBrands([]);
                setUnits([]);
            }
        };
        fetchOptions();
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setLoading(true);
            // Construct payload based on API requirements
            const payload: any = {
                name: formData.name,
                sku: formData.sku,
                category_id: formData.category_id,
                brand_id: formData.brand_id,
                unit_id: formData.unit_id,
                product_description: formData.product_description,
                alert_quantity: formData.alert_quantity,
                single_dpp: formData.single_dpp,
                single_dpp_inc_tax: formData.single_dpp_inc_tax || formData.single_dpp,
                profit_percent: formData.profit_percent,
                single_dsp: formData.single_dsp,
                single_dsp_inc_tax: formData.single_dsp_inc_tax || formData.single_dsp,
                type: "single", // Supporting single for now
            };

            await ecommerceApi.createProduct(payload as any);
            showSuccess("Product created successfully!");
            router.push("/dashboard/products");
        } catch (error) {
            console.error("Error creating product:", error);
            showError("Failed to create product");
        } finally {
            setLoading(false);
        }
    };

    const margin = (() => {
        const cost = parseFloat(formData.single_dpp);
        const price = parseFloat(formData.single_dsp);
        if (!cost || !price) return null;
        return Math.round(((price - cost) / price) * 100);
    })();

    return (
        <form onSubmit={handleSubmit}>
            <PageHeader
                back={{ href: "/dashboard/products", label: "Products" }}
                title="Add product"
                description="Create a new item for your store and POS."
                actions={
                    <>
                        <DLinkButton href="/dashboard/products" variant="secondary">
                            Cancel
                        </DLinkButton>
                        <DButton type="submit" loading={loading}>
                            Save product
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
                                <input name="name" value={formData.name} onChange={handleChange} placeholder="e.g. Premium cotton T-shirt" className={inputClass} required />
                            </Field>
                            <Field label="Description">
                                <textarea
                                    name="product_description"
                                    value={formData.product_description}
                                    onChange={handleChange}
                                    rows={5}
                                    placeholder="Tell shoppers what makes this product great…"
                                    className={`${inputClass} h-auto py-2`}
                                />
                            </Field>
                        </CardBody>
                    </Card>

                    <Card>
                        <CardHeader title="Pricing" />
                        <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <Field label="Cost price">
                                <Money name="single_dpp" value={formData.single_dpp} onChange={handleChange} />
                            </Field>
                            <Field label="Profit (%)">
                                <input type="number" name="profit_percent" value={formData.profit_percent} onChange={handleChange} placeholder="25" className={`${inputClass} tabular-nums`} />
                            </Field>
                            <Field label="Selling price" hint={margin !== null ? `Margin ${margin}%` : undefined}>
                                <Money name="single_dsp" value={formData.single_dsp} onChange={handleChange} />
                            </Field>
                        </CardBody>
                    </Card>

                    <Card>
                        <CardHeader title="Media" />
                        <CardBody>
                            <div className="flex items-center gap-4 rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 p-5">
                                <PhotoIcon className="h-8 w-8 shrink-0 text-zinc-300" />
                                <p className="text-sm text-zinc-500">Image upload isn&apos;t available on this form yet.</p>
                            </div>
                        </CardBody>
                    </Card>
                </div>

                <div className="space-y-6">
                    <Card>
                        <CardHeader title="Organisation" />
                        <CardBody className="space-y-4">
                            <Field label="Category">
                                <select name="category_id" value={formData.category_id} onChange={handleChange} className={selectCls}>
                                    <option value="">No category</option>
                                    {categories.map((cat, index) => (
                                        <option key={cat.id || `cat-${index}`} value={cat.id}>
                                            {cat.name}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Brand">
                                <select name="brand_id" value={formData.brand_id} onChange={handleChange} className={selectCls}>
                                    <option value="">No brand</option>
                                    {brands.map((brand, index) => (
                                        <option key={brand.id || `brand-${index}`} value={brand.id}>
                                            {brand.name}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Unit">
                                <select name="unit_id" value={formData.unit_id} onChange={handleChange} className={selectCls}>
                                    <option value="">No unit</option>
                                    {units.map((unit, index) => (
                                        <option key={unit.id || `unit-${index}`} value={unit.id}>
                                            {unit.actual_name} ({unit.short_name})
                                        </option>
                                    ))}
                                </select>
                            </Field>
                        </CardBody>
                    </Card>

                    <Card>
                        <CardHeader title="Inventory" />
                        <CardBody className="space-y-4">
                            <Field label="SKU" hint="Leave empty to generate one automatically.">
                                <input name="sku" value={formData.sku} onChange={handleChange} placeholder="e.g. TSHIRT-001" className={`${inputClass} font-mono uppercase`} />
                            </Field>
                            <Field label="Low stock alert at" hint="We flag the product when stock drops to this number.">
                                <input type="number" name="alert_quantity" value={formData.alert_quantity} onChange={handleChange} className={`${inputClass} tabular-nums`} />
                            </Field>
                        </CardBody>
                    </Card>
                </div>
            </div>
        </form>
    );
}
