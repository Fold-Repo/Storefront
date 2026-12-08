"use client";

import { useParams } from "next/navigation";
import { AdminShell } from "@/builder/admin/AdminShell";
import { TemplatesAdmin } from "@/builder/admin/TemplatesAdmin";

export default function StoreTemplatesPage() {
  const { storefrontId } = useParams<{ storefrontId: string }>();
  return (
    <AdminShell storefrontId={Number(storefrontId)} tab="templates">
      {(storefront, update) => <TemplatesAdmin storefront={storefront} onStorefrontChange={update} />}
    </AdminShell>
  );
}
