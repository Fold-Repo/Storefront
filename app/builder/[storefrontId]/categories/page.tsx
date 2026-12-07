"use client";

import { useParams } from "next/navigation";
import { AdminShell } from "@/builder/admin/AdminShell";
import { CategoriesAdmin } from "@/builder/admin/CategoriesAdmin";

export default function StoreCategoriesPage() {
  const { storefrontId } = useParams<{ storefrontId: string }>();
  return (
    <AdminShell storefrontId={Number(storefrontId)} tab="categories">
      {storefront => <CategoriesAdmin storefront={storefront} />}
    </AdminShell>
  );
}
