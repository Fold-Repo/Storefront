"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { TrashIcon, ArchiveBoxIcon } from "@heroicons/react/24/outline";
import { ecommerceApi, ProductPayload } from "@/services/ecommerceApi";
import { useToast } from "@/hooks/useToast";
import { ProductForm, ProductFormValues, productToFormValues } from "@/components/dashboard/ProductForm";
import { Card, DButton, DLinkButton, EmptyState } from "@/components/dashboard/ui";

const apiMessage = (error: unknown, fallback: string) => {
    const data = (error as { response?: { data?: { message?: string; errors?: Record<string, string> } } })?.response?.data;
    if (data?.errors && typeof data.errors === "object") {
        const first = Object.values(data.errors)[0];
        if (first) return String(first);
    }
    return data?.message || fallback;
};

export default function EditProductPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const { showError, showSuccess } = useToast();
    const [initial, setInitial] = useState<ProductFormValues | null>(null);
    const [isVariation, setIsVariation] = useState(false);
    const [notFound, setNotFound] = useState(false);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        (async () => {
            try {
                const res = await ecommerceApi.getProductById(id);
                const product = res?.data ?? res;
                if (!product) return setNotFound(true);
                setIsVariation(product.product_type === "Variation");
                setInitial(productToFormValues(product));
            } catch (error) {
                console.error("Error loading product:", error);
                setNotFound(true);
            }
        })();
    }, [id]);

    const handleSubmit = async (payload: Record<string, unknown>) => {
        try {
            setSaving(true);
            await ecommerceApi.updateProduct(id, payload as Partial<ProductPayload>);
            showSuccess("Product saved");
            router.push("/dashboard/products");
        } catch (error) {
            console.error("Error updating product:", error);
            showError(apiMessage(error, "Couldn't save the product"));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm("Delete this product? This can't be undone.")) return;
        try {
            setDeleting(true);
            await ecommerceApi.deleteProduct(id);
            showSuccess("Product deleted");
            router.push("/dashboard/products");
        } catch (error) {
            showError(apiMessage(error, "Couldn't delete the product"));
            setDeleting(false);
        }
    };

    if (notFound) {
        return (
            <Card>
                <EmptyState
                    icon={ArchiveBoxIcon}
                    title="Product not found"
                    description="It may have been deleted."
                    action={<DLinkButton href="/dashboard/products">Back to products</DLinkButton>}
                />
            </Card>
        );
    }

    if (!initial) {
        return (
            <div className="space-y-6">
                <div className="h-8 w-56 animate-pulse rounded bg-zinc-200" />
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    <div className="h-80 animate-pulse rounded-xl bg-zinc-100 lg:col-span-2" />
                    <div className="h-80 animate-pulse rounded-xl bg-zinc-100" />
                </div>
            </div>
        );
    }

    return (
        <ProductForm
            mode="edit"
            initial={initial}
            isVariation={isVariation}
            submitting={saving}
            onSubmit={handleSubmit}
            onError={showError}
            extraActions={
                <DButton variant="ghost" icon={TrashIcon} onClick={handleDelete} loading={deleting} className="text-red-600 hover:bg-red-50 hover:text-red-700">
                    Delete
                </DButton>
            }
        />
    );
}
