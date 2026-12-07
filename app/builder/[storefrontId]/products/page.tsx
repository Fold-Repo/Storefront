"use client";

import { useParams } from "next/navigation";
import { AdminShell } from "@/builder/admin/AdminShell";
import { ProductsAdmin } from "@/builder/admin/ProductsAdmin";

export default function StoreProductsPage() {
  const { storefrontId } = useParams<{ storefrontId: string }>();
  return (
    <AdminShell storefrontId={Number(storefrontId)} tab="products">
      {storefront => <ProductsAdmin storefront={storefront} />}
    </AdminShell>
  );
}
