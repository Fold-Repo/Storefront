"use client";

import { useParams } from "next/navigation";
import { OrdersAdmin } from "@/builder/admin/OrdersAdmin";
import { AdminShell } from "@/builder/admin/AdminShell";

export default function StoreOrdersPage() {
  const { storefrontId } = useParams<{ storefrontId: string }>();
  const id = Number(storefrontId);
  return <AdminShell storefrontId={id} tab="orders">{storefront => <OrdersAdmin storefront={storefront} />}</AdminShell>;
}
