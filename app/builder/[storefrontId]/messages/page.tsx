"use client";

import { useParams } from "next/navigation";
import { AdminShell } from "@/builder/admin/AdminShell";
import { MessagesAdmin } from "@/builder/admin/MessagesAdmin";

export default function StoreMessagesPage() {
  const { storefrontId } = useParams<{ storefrontId: string }>();
  return (
    <AdminShell storefrontId={Number(storefrontId)} tab="messages">
      {storefront => <MessagesAdmin storefront={storefront} />}
    </AdminShell>
  );
}
