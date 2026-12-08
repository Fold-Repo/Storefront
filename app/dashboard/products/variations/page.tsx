"use client";

import React, { useState, useEffect } from "react";
import { ecommerceApi } from "@/services/ecommerceApi";
import { useToast } from "@/hooks/useToast";
import { PlusIcon, XMarkIcon, ViewColumnsIcon } from "@heroicons/react/24/outline";
import { PageHeader, Card, CardHeader, CardBody, DButton, Field, inputClass, Table, THead, TBody, TR, TD, TableSkeleton, EmptyState, Badge } from "@/components/dashboard/ui";
import { ProductsTabs, CatalogLayout } from "@/components/dashboard/ProductsTabs";

export default function VariationsPage() {
    const [variations, setVariations] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [name, setName] = useState("");
    const [values, setValues] = useState<string[]>([""]);
    const [saving, setSaving] = useState(false);
    const { showError, showSuccess } = useToast();

    const fetchVariations = async () => {
        try {
            setLoading(true);
            const data = await ecommerceApi.getVariations();
            setVariations(Array.isArray(data) ? data : data?.data || []);
        } catch (error) {
            console.error("Error fetching variations:", error);
            showError("Failed to load variations");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchVariations();
    }, []);

    const addValue = () => setValues([...values, ""]);
    const removeValue = (index: number) => setValues(values.filter((_, i) => i !== index));
    const updateValue = (index: number, val: string) => {
        const newValues = [...values];
        newValues[index] = val;
        setValues(newValues);
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        const filteredValues = values.filter(v => v.trim());
        if (!name || filteredValues.length === 0) return;
        try {
            setSaving(true);
            await ecommerceApi.createVariation({ name, values: filteredValues });
            showSuccess("Variation created");
            setName("");
            setValues([""]);
            fetchVariations();
        } catch (error) {
            showError("Failed to create variation");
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
                        <CardHeader title="New variation" description="Options like size or colour that products can come in." />
                        <CardBody>
                            <form onSubmit={handleCreate} className="space-y-4">
                                <Field label="Name" required>
                                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Colour, Size" className={inputClass} />
                                </Field>
                                <div>
                                    <span className="mb-1.5 block text-sm font-medium text-zinc-700">Values</span>
                                    <div className="space-y-2">
                                        {values.map((val, idx) => (
                                            <div key={idx} className="flex gap-2">
                                                <input value={val} onChange={(e) => updateValue(idx, e.target.value)} placeholder="e.g. Red, XL" className={inputClass} aria-label={`Value ${idx + 1}`} />
                                                {values.length > 1 && (
                                                    <button type="button" onClick={() => removeValue(idx)} className="rounded-lg px-2 text-zinc-400 hover:bg-zinc-100 hover:text-red-600" aria-label="Remove value">
                                                        <XMarkIcon className="h-4 w-4" />
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                        <button type="button" onClick={addValue} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-zinc-300 py-2 text-sm font-medium text-zinc-500 hover:border-zinc-400 hover:text-zinc-700">
                                            <PlusIcon className="h-4 w-4" /> Add value
                                        </button>
                                    </div>
                                </div>
                                <DButton type="submit" loading={saving} icon={PlusIcon} className="w-full">
                                    Create variation
                                </DButton>
                            </form>
                        </CardBody>
                    </Card>
                }
            >
                <Card className="overflow-hidden">
                    <CardHeader title="Variations" description={loading ? undefined : `${variations.length} total`} />
                    {loading ? (
                        <TableSkeleton rows={5} cols={2} />
                    ) : variations.length === 0 ? (
                        <EmptyState icon={ViewColumnsIcon} title="No variations yet" description="Create your first variation with the form." />
                    ) : (
                        <Table>
                            <THead columns={["Variation", "Values"]} />
                            <TBody>
                                {variations.map((item: any, index: number) => (
                                    <TR key={item.id ?? `row-${index}`}>
                                        <TD className="font-medium text-zinc-900">{item.name}</TD>
                                        <TD>
                                            <div className="flex flex-wrap gap-1">
                                                {item.values?.map((v: any, i: number) => (
                                                    <Badge key={i}>{v.name || v}</Badge>
                                                ))}
                                            </div>
                                        </TD>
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
