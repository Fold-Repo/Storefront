"use client";

import React, { useState, useEffect } from "react";
import { ecommerceApi } from "@/services/ecommerceApi";
import { useToast } from "@/hooks/useToast";
import { PlusIcon, XMarkIcon, BriefcaseIcon } from "@heroicons/react/24/outline";
import { PageHeader, Card, CardHeader, CardBody, DButton, Field, inputClass, Table, THead, TBody, TR, TD, TableSkeleton, EmptyState, Badge } from "@/components/dashboard/ui";
import { ProductsTabs, CatalogLayout } from "@/components/dashboard/ProductsTabs";

export default function BrandsPage() {
    const [brands, setBrands] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [saving, setSaving] = useState(false);
    const { showError, showSuccess } = useToast();

    const fetchBrands = async () => {
        try {
            setLoading(true);
            const data = await ecommerceApi.getBrands();
            setBrands(Array.isArray(data) ? data : data?.data || []);
        } catch (error) {
            console.error("Error fetching brands:", error);
            showError("Failed to load brands");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBrands();
    }, []);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name) return;
        try {
            setSaving(true);
            await ecommerceApi.createBrand({ name, description });
            showSuccess("Brand created");
            setName("");
            setDescription("");
            fetchBrands();
        } catch (error) {
            showError("Failed to create brand");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div>
            <PageHeader title="Products" description="Manage your catalog and how products are organised." />
            <ProductsTabs />
            <CatalogLayout
                form={
                    <Card>
                        <CardHeader title="New brand" description="Brands help shoppers find products they trust." />
                        <CardBody>
                            <form onSubmit={handleCreate} className="space-y-4">
                                <Field label="Name" required>
                                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Nike" className={inputClass} />
                                </Field>
                                <Field label="Description">
                                    <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" rows={3} className={`${inputClass} h-auto py-2`} />
                                </Field>
                                <DButton type="submit" loading={saving} icon={PlusIcon} className="w-full">
                                    Create brand
                                </DButton>
                            </form>
                        </CardBody>
                    </Card>
                }
            >
                <Card className="overflow-hidden">
                    <CardHeader title="Brands" description={loading ? undefined : `${brands.length} total`} />
                    {loading ? (
                        <TableSkeleton rows={5} cols={2} />
                    ) : brands.length === 0 ? (
                        <EmptyState icon={BriefcaseIcon} title="No brands yet" description="Create your first brand with the form." />
                    ) : (
                        <Table>
                            <THead columns={["Name", "Description"]} />
                            <TBody>
                                {brands.map((item: any, index: number) => (
                                    <TR key={item.id ?? `row-${index}`}>
                                        <TD className="font-medium text-zinc-900">{item.name}</TD>
                                        <TD className="max-w-xs truncate text-zinc-500">{item.description || "—"}</TD>
                                    </TR>
                                ))}
                            </TBody>
                        </Table>
                    )}
                </Card>
            </CatalogLayout>
        </div>
    );
}
