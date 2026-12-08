"use client";

import React, { useState, useEffect } from "react";
import { ecommerceApi } from "@/services/ecommerceApi";
import { useToast } from "@/hooks/useToast";
import { PlusIcon, XMarkIcon, TagIcon } from "@heroicons/react/24/outline";
import { PageHeader, Card, CardHeader, CardBody, DButton, Field, inputClass, Table, THead, TBody, TR, TD, TableSkeleton, EmptyState, Badge } from "@/components/dashboard/ui";
import { ProductsTabs, CatalogLayout } from "@/components/dashboard/ProductsTabs";

export default function CategoriesPage() {
    const [categories, setCategories] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [saving, setSaving] = useState(false);
    const { showError, showSuccess } = useToast();

    const fetchCategories = async () => {
        try {
            setLoading(true);
            const data = await ecommerceApi.getCategories();
            // Handle different response formats
            if (Array.isArray(data)) {
                setCategories(data);
            } else if (data?.data && Array.isArray(data.data)) {
                setCategories(data.data);
            } else if (data?.categories && Array.isArray(data.categories)) {
                setCategories(data.categories);
            } else {
                setCategories([]);
            }
        } catch (error: any) {
            console.error("Error fetching categories:", error);
            // Only show error if it's not a 404 (endpoint not implemented)
            if (error.response?.status !== 404) {
                showError("Failed to load categories");
            }
            setCategories([]); // Set empty array on error
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCategories();
    }, []);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name) return;
        try {
            setSaving(true);
            await ecommerceApi.createCategory({ name, description });
            showSuccess("Category created");
            setName("");
            setDescription("");
            fetchCategories();
        } catch (error) {
            showError("Failed to create category");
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
                        <CardHeader title="New category" description="Group products so shoppers can browse them." />
                        <CardBody>
                            <form onSubmit={handleCreate} className="space-y-4">
                                <Field label="Name" required>
                                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Electronics" className={inputClass} />
                                </Field>
                                <Field label="Description">
                                    <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" rows={3} className={`${inputClass} h-auto py-2`} />
                                </Field>
                                <DButton type="submit" loading={saving} icon={PlusIcon} className="w-full">
                                    Create category
                                </DButton>
                            </form>
                        </CardBody>
                    </Card>
                }
            >
                <Card className="overflow-hidden">
                    <CardHeader title="Categories" description={loading ? undefined : `${categories.length} total`} />
                    {loading ? (
                        <TableSkeleton rows={5} cols={2} />
                    ) : categories.length === 0 ? (
                        <EmptyState icon={TagIcon} title="No categories yet" description="Create your first category with the form." />
                    ) : (
                        <Table>
                            <THead columns={["Name", "Description"]} />
                            <TBody>
                                {categories.map((item: any, index: number) => (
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
