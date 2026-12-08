"use client";

import { useParams } from "next/navigation";
import { AdminShell } from "@/builder/admin/AdminShell";
import { CheckoutSettingsAdmin } from "@/builder/admin/CheckoutSettingsAdmin";

export default function StoreCheckoutSettingsPage() {
  const { storefrontId } = useParams<{ storefrontId: string }>();
  const id = Number(storefrontId);
  return (
    <AdminShell storefrontId={id} tab="checkout">
      {(storefront, update) => <CheckoutSettingsAdmin storefront={storefront} onSaved={update} />}
    </AdminShell>
  );
}
