"use client";

import React, { useState } from "react";
import { ecommerceApi } from "@/services/ecommerceApi";
import { parseCSV, mapCSVToProduct } from "@/utils/csv";
import { useToast } from "@/hooks/useToast";
import { CloudArrowUpIcon, DocumentChartBarIcon, CheckCircleIcon, ExclamationCircleIcon } from "@heroicons/react/24/outline";
import { PageHeader, Card, CardHeader, CardBody, DButton, DLinkButton, Table, THead, TBody, TR, TD, EmptyState, useFormatMoney } from "@/components/dashboard/ui";
import { ProductsTabs, CatalogLayout } from "@/components/dashboard/ProductsTabs";

export default function BulkImportPage() {
    const formatMoney = useFormatMoney();
    const { showError, showSuccess } = useToast();
    const [previewData, setPreviewData] = useState<any[]>([]);
    const [importing, setImporting] = useState(false);
    const [importResults, setImportResults] = useState<{ success: number; failed: number } | null>(null);

    const [fileName, setFileName] = useState("");

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setFileName(file.name);
        setImportResults(null);

        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result as string;
            const parsed = parseCSV(text);
            const mapped = parsed.map(mapCSVToProduct);
            setPreviewData(mapped);
        };
        reader.readAsText(file);
    };

    const handleImport = async () => {
        if (previewData.length === 0) return;
        setImporting(true);
        let successCount = 0;
        let failedCount = 0;

        for (const product of previewData) {
            try {
                await ecommerceApi.createProduct(product);
                successCount++;
            } catch (error) {
                console.error("Failed to import product:", product.name, error);
                failedCount++;
            }
        }

        setImportResults({ success: successCount, failed: failedCount });
        setImporting(false);
        showSuccess(`Import complete: ${successCount} successful, ${failedCount} failed.`);
    };

    return (
        <div>
            <PageHeader title="Products" description="Manage your catalog and how products are organised." />
            <ProductsTabs />
            <CatalogLayout
                form={
                    <Card>
                        <CardHeader title="Upload a CSV" description="Add many products at once." icon={CloudArrowUpIcon} />
                        <CardBody className="space-y-4">
                            <label className="group relative flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-zinc-200 bg-zinc-50/60 px-6 py-8 text-center transition-colors hover:border-blue-300 hover:bg-blue-50/40">
                                <input type="file" accept=".csv" onChange={handleFileUpload} className="sr-only" />
                                <DocumentChartBarIcon className="h-8 w-8 text-zinc-300 group-hover:text-blue-500" />
                                <span className="text-sm font-medium text-zinc-900">{fileName || "Choose a CSV file"}</span>
                                <span className="text-xs text-zinc-500">{fileName ? "Click to choose another file" : "or drag it here · .csv only"}</span>
                            </label>

                            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600">
                                <p className="mb-1 font-medium text-zinc-900">CSV format</p>
                                <ul className="list-disc space-y-0.5 pl-4">
                                    <li>Headers: Name, SKU, Description, Category_ID, Price</li>
                                    <li>Dates as YYYY-MM-DD</li>
                                    <li>Up to 500 rows per upload</li>
                                </ul>
                            </div>

                            {previewData.length > 0 && !importResults && (
                                <DButton onClick={handleImport} loading={importing} icon={CloudArrowUpIcon} className="w-full">
                                    Import {previewData.length} products
                                </DButton>
                            )}

                            {importResults && (
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                                        <span className="flex items-center gap-2"><CheckCircleIcon className="h-4 w-4" /> Imported</span>
                                        <span className="font-semibold tabular-nums">{importResults.success}</span>
                                    </div>
                                    <div className="flex items-center justify-between rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                                        <span className="flex items-center gap-2"><ExclamationCircleIcon className="h-4 w-4" /> Failed</span>
                                        <span className="font-semibold tabular-nums">{importResults.failed}</span>
                                    </div>
                                    <DLinkButton href="/dashboard/products" variant="secondary" className="w-full">
                                        View products
                                    </DLinkButton>
                                </div>
                            )}
                        </CardBody>
                    </Card>
                }
            >
                <Card className="overflow-hidden">
                    <CardHeader title="Preview" description={previewData.length ? `${previewData.length} rows ready to import` : "Check your rows before importing."} />
                    {previewData.length > 0 ? (
                        <Table>
                            <THead columns={["Product", "SKU", { label: "Price", align: "right" }]} />
                            <TBody>
                                {previewData.map((row, idx) => (
                                    <TR key={idx}>
                                        <TD className="font-medium text-zinc-900">{row.name}</TD>
                                        <TD className="font-mono text-xs text-zinc-500">{row.sku}</TD>
                                        <TD align="right" className="tabular-nums">{formatMoney(row.single_dsp)}</TD>
                                    </TR>
                                ))}
                            </TBody>
                        </Table>
                    ) : (
                        <EmptyState icon={DocumentChartBarIcon} title="Nothing to preview yet" description="Upload a CSV and its rows will show here." />
                    )}
                </Card>
            </CatalogLayout>
        </div>
    );
}
