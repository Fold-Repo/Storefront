"use client";

import React from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useWhatsAppSettings, useUpdateSettings } from "@/hooks/useWhatsApp";
import type { UpdateSettingsInput } from "@/types/whatsapp";
import { useToast } from "@/hooks";
import { SettingsForm } from "@/components/whatsapp/SettingsForm";

export default function WhatsAppSettingsPage() {
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();
  const businessId = user?.business_id;

  const { data: settings, isLoading } = useWhatsAppSettings(businessId || 0);
  const updateMutation = useUpdateSettings(businessId || 0);

  if (!businessId) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
          <p className="text-yellow-800">Please set up your business first to use WhatsApp Commerce.</p>
        </div>
      </div>
    );
  }

  const handleSave = async (data: UpdateSettingsInput) => {
    try {
      await updateMutation.mutateAsync(data);
      showSuccess("Settings saved successfully!");
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showError(message || "Failed to save settings");
    }
  };

  return (
    <div className="max-w-3xl">
      {isLoading ? (
        <div className="animate-pulse space-y-4">
          <div className="h-32 bg-zinc-200 rounded-xl"></div>
        </div>
      ) : (
        <SettingsForm
          settings={settings}
          onSubmit={handleSave}
          isLoading={updateMutation.isPending}
        />
      )}
    </div>
  );
}
