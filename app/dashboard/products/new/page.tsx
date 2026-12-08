"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ecommerceApi, ProductPayload } from "@/services/ecommerceApi";
import { useToast } from "@/hooks/useToast";
import { ProductForm } from "@/components/dashboard/ProductForm";

const apiMessage = (error: unknown, fallback: string) => {
    const data = (error as { response?: { data?: { message?: string; errors?: Record<string, string> | string[] } } })?.response?.data;
    if (data?.errors && typeof data.errors === "object") {
        const first = Object.values(data.errors)[0];
        if (first) return String(first);
    }
    return data?.message || fallback;
};

export default function NewProductPage() {
    const router = useRouter();
    const { showError, showSuccess } = useToast();
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (payload: Record<string, unknown>) => {
        try {
            setSaving(true);
            await ecommerceApi.createProduct(payload as unknown as ProductPayload);
            showSuccess("Product created");
            router.push("/dashboard/products");
        } catch (error) {
            console.error("Error creating product:", error);
            showError(apiMessage(error, "Couldn't create the product"));
        } finally {
            setSaving(false);
        }
    };

    return <ProductForm mode="create" submitting={saving} onSubmit={handleSubmit} onError={showError} />;
}

