"use client";

import { useParams } from "next/navigation";
import { AdminShell } from "@/builder/admin/AdminShell";
import { DomainAdmin } from "@/builder/admin/DomainAdmin";

export default function StoreDomainPage() {
  const { storefrontId } = useParams<{ storefrontId: string }>();
  const id = Number(storefrontId);
  return (
    <AdminShell storefrontId={id} tab="domain">
      {(storefront, update) => <DomainAdmin storefront={storefront} onChanged={update} />}
    </AdminShell>
  );
}
