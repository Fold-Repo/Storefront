"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useCampaigns } from "@/hooks";
import { useCreateCampaign, useRunCampaign } from "@/hooks/useWhatsApp";
import type { MarketingCampaign } from "@/types/whatsapp";
import { Button, Input, TextArea } from "@/components/ui";
import { Card, DButton, EmptyState, Badge, statusTone } from "@/components/dashboard/ui";
import { useToast } from "@/hooks";
import {
  ArrowLeftIcon,
  PlusIcon,
  PlayIcon,
  ClockIcon,
  MegaphoneIcon,
} from "@heroicons/react/24/outline";

export default function WhatsAppCampaignsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const businessId = user?.business_id;
  
  // Get campaigns query
  const { data: campaignsData, isLoading: loading } = useCampaigns(businessId || 0, undefined, {
    // Campaigns send in the background: refresh while one is running or due.
    refetchInterval: (data) => {
      const list = data?.campaigns || data?.items || [];
      return list.some((c: MarketingCampaign) => c.status === "running" || c.status === "scheduled") ? 5000 : false;
    },
  });
  // Handle PaginatedResponse structure - campaigns can be in campaigns property or items property
  // PaginatedResponse has: campaigns?, items?, sessions?, pagination
  const campaigns: MarketingCampaign[] = campaignsData?.campaigns || campaignsData?.items || [];
  
  // Mutations
  const createCampaignMutation = useCreateCampaign();
  const runCampaignMutation = useRunCampaign(businessId || 0);
  
  const { showSuccess, showError } = useToast();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [running, setRunning] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    template_name: "",
    scheduled_at: "",
  });

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.template_name) {
      showError("Name and template name are required");
      return;
    }

    if (!businessId) {
      showError("Business ID is required");
      return;
    }

    setCreating(true);
    try {
      await createCampaignMutation.mutateAsync({
        business_id: businessId,
        name: formData.name,
        description: formData.description || undefined,
        template_name: formData.template_name,
        // datetime-local has no time zone: send the moment the merchant meant, in UTC.
        scheduled_at: formData.scheduled_at ? new Date(formData.scheduled_at).toISOString() : undefined,
      });
      showSuccess("Campaign created successfully");
      setFormData({ name: "", description: "", template_name: "", scheduled_at: "" });
      setShowCreateModal(false);
    } catch (error: unknown) {
      showError(error instanceof Error ? error.message : "Failed to create campaign");
    } finally {
      setCreating(false);
    }
  };

  const handleRunCampaign = async (campaignId: string) => {
    if (!businessId) {
      showError("Business ID is required");
      return;
    }

    if (!window.confirm("Send this campaign to all matching subscribers now?")) return;

    setRunning(campaignId);
    try {
      // The server sends from the business's connected WhatsApp number.
      await runCampaignMutation.mutateAsync({ campaignId: parseInt(campaignId) });
      showSuccess("Campaign started. Progress updates here as messages go out.");
    } catch (error: unknown) {
      showError(error instanceof Error ? error.message : "Failed to run campaign");
    } finally {
      setRunning(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'running':
        return 'bg-blue-100 text-blue-800';
      case 'scheduled':
        return 'bg-yellow-100 text-yellow-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-zinc-100 text-zinc-800';
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-zinc-500">Create broadcasts to your subscribers and track delivery.</p>
        <DButton icon={PlusIcon} onClick={() => setShowCreateModal(true)}>
          New campaign
        </DButton>
      </div>

      {/* Campaigns List */}
      {loading ? (
        <div className="text-center py-12">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent"></div>
          <p className="mt-2 text-sm text-zinc-500">Loading campaigns…</p>
        </div>
      ) : campaigns.length === 0 ? (
        <Card>
          <EmptyState
            icon={MegaphoneIcon}
            title="No campaigns yet"
            description="Send your first WhatsApp broadcast to your opted-in subscribers."
            action={<DButton icon={PlusIcon} onClick={() => setShowCreateModal(true)}>New campaign</DButton>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {campaigns.map((campaign) => (
            <div
              key={campaign.id}
              className="rounded-xl border border-zinc-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="mb-1 text-base font-semibold text-zinc-900">{campaign.name}</h3>
                  <p className="text-sm text-zinc-600 mb-3 whitespace-pre-wrap">
                    {campaign.description || campaign.template_name || "No description"}
                  </p>
                  {campaign.template_components && campaign.template_components.length > 0 && (
                    <div className="text-sm text-zinc-500">
                      Template: {campaign.template_name}
                    </div>
                  )}
                </div>
                <Badge tone={statusTone(campaign.status)} className="capitalize">
                  {campaign.status}
                </Badge>
              </div>

              <div className="mb-4 grid grid-cols-2 gap-4 rounded-lg bg-zinc-50 p-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-zinc-500 mb-1">Sent</p>
                  <p className="text-lg font-semibold text-zinc-900">{campaign.sent_count || 0}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 mb-1">Delivered</p>
                  <p className="text-lg font-semibold text-green-600">{campaign.delivered_count || 0}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 mb-1">Failed</p>
                  <p className="text-lg font-semibold text-red-600">{campaign.failed_count || 0}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 mb-1">Target</p>
                  <p className="text-lg font-semibold text-blue-600">{campaign.target_count || 0}</p>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="text-sm text-zinc-500">
                  Created {new Date(campaign.created_at).toLocaleDateString()}
                  {campaign.scheduled_at && (
                    <span className="ml-4">
                      <ClockIcon className="w-4 h-4 inline mr-1" />
                      Scheduled: {new Date(campaign.scheduled_at).toLocaleString()}
                    </span>
                  )}
                </div>
                {(campaign.status === 'draft' || campaign.status === 'scheduled' || campaign.status === 'paused') && (
                  <DButton
                    icon={PlayIcon}
                    onClick={() => handleRunCampaign(String(campaign.id))}
                    loading={running === String(campaign.id)}
                  >
                    {campaign.status === 'paused' ? 'Resume' : 'Run now'}
                  </DButton>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Campaign Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 backdrop-blur-[1px]">
          <div className="bg-white rounded-xl shadow-xl p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-zinc-900 mb-4">Create Campaign</h2>
            <form onSubmit={handleCreateCampaign}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-2">
                    Campaign Name <span className="text-red-500">*</span>
                  </label>
                  <Input
                    name="campaign_name"
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="Summer Sale 2024"
                    required
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-2">
                    Description (Optional)
                  </label>
                  <TextArea
                    name="description"
                    value={formData.description}
                    onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder="Campaign description..."
                    rows={4}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-2">
                    Template Name <span className="text-red-500">*</span>
                  </label>
                  <Input
                    name="template_name"
                    type="text"
                    value={formData.template_name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, template_name: e.target.value }))}
                    placeholder="summer_sale_2024"
                    required
                    className="w-full"
                  />
                  <p className="text-xs text-zinc-500 mt-1">
                    WhatsApp template name (must be approved by Meta)
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-2">
                    Schedule Time (Optional)
                  </label>
                  <Input
                    name="scheduled_at"
                    type="datetime-local"
                    value={formData.scheduled_at}
                    onChange={(e) => setFormData((prev) => ({ ...prev, scheduled_at: e.target.value }))}
                    className="w-full"
                  />
                  <p className="text-xs text-zinc-500 mt-1">
                    Leave empty to save as a draft and send it with Run Now. Scheduled campaigns send automatically.
                  </p>
                </div>
              </div>
              <div className="mt-6 flex gap-4">
                <Button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white flex-1"
                  loading={creating}
                >
                  Create Campaign
                </Button>
                <Button
                  type="button"
                  variant="bordered"
                  onClick={() => {
                    setShowCreateModal(false);
                    setFormData({ name: "", description: "", template_name: "", scheduled_at: "" });
                  }}
                  className="border-zinc-300 text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
