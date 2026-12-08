"use client";

import React, { useState, useEffect } from "react";
import { ecommerceApi } from "@/services/ecommerceApi";
import { useToast } from "@/hooks/useToast";
import { PlusIcon, XMarkIcon, ScaleIcon } from "@heroicons/react/24/outline";
import { PageHeader, Card, CardHeader, CardBody, DButton, Field, inputClass, Table, THead, TBody, TR, TD, TableSkeleton, EmptyState, Badge } from "@/components/dashboard/ui";
import { ProductsTabs, CatalogLayout } from "@/components/dashboard/ProductsTabs";

export default function UnitsPage() {
    const [units, setUnits] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [actualName, setActualName] = useState("");
    const [shortName, setShortName] = useState("");
    const [saving, setSaving] = useState(false);
    const { showError, showSuccess } = useToast();

    const fetchUnits = async () => {
        try {
            setLoading(true);
            const data = await ecommerceApi.getUnits();
            setUnits(Array.isArray(data) ? data : data?.data || []);
        } catch (error) {
            console.error("Error fetching units:", error);
            showError("Failed to load units");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUnits();
    }, []);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!actualName || !shortName) return;
        try {
            setSaving(true);
            await ecommerceApi.createUnit({ name: actualName, short_name: shortName || actualName });
            showSuccess("Unit created");
            setActualName("");
            setShortName("");
            fetchUnits();
        } catch (error) {
            showError("Failed to create unit");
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
                        <CardHeader title="New unit" description="How a product is measured or sold." />
                        <CardBody>
                            <form onSubmit={handleCreate} className="space-y-4">
                                <Field label="Unit name" required>
                                    <input value={actualName} onChange={(e) => setActualName(e.target.value)} placeholder="e.g. Kilograms, Pieces" className={inputClass} />
                                </Field>
                                <Field label="Short name">
                                    <input value={shortName} onChange={(e) => setShortName(e.target.value)} placeholder="e.g. kg, pcs" className={inputClass} />
                                </Field>
                                <DButton type="submit" loading={saving} icon={PlusIcon} className="w-full">
                                    Create unit
                                </DButton>
                            </form>
                        </CardBody>
                    </Card>
                }
            >
                <Card className="overflow-hidden">
                    <CardHeader title="Units" description={loading ? undefined : `${units.length} total`} />
                    {loading ? (
                        <TableSkeleton rows={5} cols={2} />
                    ) : units.length === 0 ? (
                        <EmptyState icon={ScaleIcon} title="No units yet" description="Create your first unit with the form." />
                    ) : (
                        <Table>
                            <THead columns={["Name", "Short name"]} />
                            <TBody>
                                {units.map((item: any, index: number) => (
                                    <TR key={item.id ?? `row-${index}`}>
                                        <TD className="font-medium text-zinc-900">{item.name ?? item.actual_name}</TD>
                                        <TD><Badge>{item.short_name}</Badge></TD>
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
