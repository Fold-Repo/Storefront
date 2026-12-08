"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useWhatsAppOverview } from "@/hooks/useWhatsApp";
import { Card, CardHeader } from "@/components/dashboard/ui";
import {
  ChatBubbleLeftRightIcon,
  PlusIcon,
  Cog6ToothIcon,
  MegaphoneIcon,
  ListBulletIcon,
  CheckCircleIcon,
  XCircleIcon,
  CurrencyDollarIcon,
  ShoppingBagIcon,
} from "@heroicons/react/24/outline";
import { ConnectionStatusCard } from "@/components/whatsapp/ConnectionStatusCard";
import { StatsCards } from "@/components/whatsapp/StatsCards";
import { RecentConversationsTable } from "@/components/whatsapp/RecentConversationsTable";

export default function WhatsAppOverviewPage() {
  const router = useRouter();
  const { user } = useAuth();
  const businessId = user?.business_id;

  const { data: overview, isLoading, error } = useWhatsAppOverview(businessId || 0);

  if (!businessId) {
    return (
      <div>
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
          <p className="text-yellow-800">Please set up your business first to use WhatsApp Commerce.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div>
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-zinc-200 rounded w-1/3"></div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 bg-zinc-200 rounded-xl"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
          <p className="text-red-800">Failed to load WhatsApp overview. Please try again.</p>
        </div>
      </div>
    );
  }

  const stats = overview?.stats || {
    active_sessions: 0,
    sessions_today: 0,
    sales_today: 0,
    revenue_today: 0,
  };

  const actions = [
    { href: "/dashboard/whatsapp/connect", icon: PlusIcon, title: overview?.is_connected ? "Manage numbers" : "Connect a number", desc: "Link your WhatsApp Business account" },
    { href: "/dashboard/whatsapp/campaigns", icon: MegaphoneIcon, title: "New campaign", desc: "Broadcast to opted-in subscribers" },
    { href: "/dashboard/whatsapp/conversations", icon: ListBulletIcon, title: "Conversations", desc: "Reply to shoppers and track orders" },
    { href: "/dashboard/whatsapp/settings", icon: Cog6ToothIcon, title: "Settings", desc: "Greeting, payments and automation" },
  ];

  return (
    <div className="space-y-6">
      <ConnectionStatusCard connectedNumber={overview?.connected_number} isConnected={overview?.is_connected} />

      <StatsCards stats={stats} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            className="group flex items-start gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:border-zinc-300"
          >
            <div className="rounded-lg bg-zinc-100 p-2 text-zinc-600 group-hover:bg-blue-50 group-hover:text-blue-600">
              <a.icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-900">{a.title}</p>
              <p className="text-xs text-zinc-500">{a.desc}</p>
            </div>
          </Link>
        ))}
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="Recent conversations"
          actions={
            <Link href="/dashboard/whatsapp/conversations" className="text-sm font-medium text-blue-600 hover:text-blue-700">
              View all
            </Link>
          }
        />
        <div className="p-2 sm:p-4">
          <RecentConversationsTable conversations={overview?.recent_conversations || []} />
        </div>
      </Card>
    </div>
  );
}
