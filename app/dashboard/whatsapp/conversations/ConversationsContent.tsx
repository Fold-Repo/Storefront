"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useWhatsAppSessions, useWhatsAppSession } from "@/hooks/useWhatsApp";
import { SessionsTable } from "@/components/whatsapp/SessionsTable";
import { SessionDetailDrawer } from "@/components/whatsapp/SessionDetailDrawer";
import type { SessionFilters } from "@/types/whatsapp";

export const ConversationsContent: React.FC = () => {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const businessId = user?.business_id;
  const selectedSessionId = searchParams.get("session");

  const [filters, setFilters] = useState<SessionFilters>({
    page: 1,
    limit: 20,
    step: undefined,
    payment_status: undefined,
    search: undefined,
  });

  const { data: sessionsData, isLoading } = useWhatsAppSessions(businessId || 0, filters);
  const { data: selectedSession } = useWhatsAppSession(selectedSessionId || "");

  if (!businessId) {
    return (
      <div className="w-full max-w-4xl mx-auto p-4 sm:p-6">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
          <p className="text-yellow-800 text-sm sm:text-base">Please set up your business first to use WhatsApp Commerce.</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <SessionsTable
        sessions={sessionsData?.sessions || []}
        pagination={sessionsData?.pagination}
        isLoading={isLoading}
        filters={filters}
        onFiltersChange={setFilters}
      />

      {selectedSessionId && selectedSession && (
        <SessionDetailDrawer
          session={selectedSession}
          isOpen={!!selectedSessionId}
          onClose={() => window.history.pushState({}, "", "/dashboard/whatsapp/conversations")}
        />
      )}
    </div>
  );
};
