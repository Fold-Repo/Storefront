"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useMarketingSubscribers, useCreateSubscriber, useUpdateSubscriber } from "@/hooks";
import { Button, Input } from "@/components/ui";
import { DButton, StatCard } from "@/components/dashboard/ui";
import type { MarketingSubscriber, SubscriberStatus } from "@/types/whatsapp";
import { useToast } from "@/hooks";
import { SearchInput } from "@/components/reusable";
import {
  ArrowLeftIcon,
  PlusIcon,
  UserPlusIcon,
  CheckCircleIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline";

export default function WhatsAppMarketingPage() {
  const router = useRouter();
  const { user } = useAuth();
  const businessId = user?.business_id;
  const { data: subscribersData, isLoading: loading, refetch } = useMarketingSubscribers(businessId || 0);
  const subscribers: MarketingSubscriber[] = subscribersData?.items || [];
  const createSubscriberMutation = useCreateSubscriber();
  const updateSubscriberMutation = useUpdateSubscriber();
  const { showSuccess, showError } = useToast();

  const [searchQuery, setSearchQuery] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [newSubscriber, setNewSubscriber] = useState({ phone: "", name: "" });
  const [adding, setAdding] = useState(false);

  const filteredSubscribers = subscribers.filter((sub) => {
    const matchesSearch = 
      sub.phone_number.includes(searchQuery) ||
      (sub.name && sub.name.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch;
  });

  const handleAddSubscriber = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubscriber.phone || !businessId) {
      showError("Phone number is required");
      return;
    }

    setAdding(true);
    try {
      await createSubscriberMutation.mutateAsync({
        business_id: businessId,
        phone_number: newSubscriber.phone,
        name: newSubscriber.name || undefined,
      });
      setNewSubscriber({ phone: "", name: "" });
      setShowAddModal(false);
      showSuccess("Subscriber added successfully");
    } catch (error) {
      showError("Failed to add subscriber");
    } finally {
      setAdding(false);
    }
  };

  const handleToggleStatus = async (phone: string, currentStatus: SubscriberStatus) => {
    const subscriber = subscribers.find(s => s.phone_number === phone);
    if (!subscriber || !subscriber.id) {
      showError("Subscriber not found");
      return;
    }

    const newStatus = currentStatus === 'opted_in' ? 'opted_out' : 'opted_in';
    try {
      await updateSubscriberMutation.mutateAsync({
        id: subscriber.id,
        data: { status: newStatus },
      });
      showSuccess(`Subscriber ${newStatus === 'opted_in' ? 'opted in' : 'opted out'} successfully`);
    } catch (error) {
      showError("Failed to update subscriber status");
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-zinc-500">People who agreed to get marketing messages from you on WhatsApp.</p>
        <DButton icon={PlusIcon} onClick={() => setShowAddModal(true)}>
          Add subscriber
        </DButton>
      </div>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total subscribers" value={subscribers.length} icon={UserPlusIcon} />
        <StatCard label="Opted in" value={subscribers.filter(s => s.status === 'opted_in').length} icon={CheckCircleIcon} />
        <StatCard label="Opted out" value={subscribers.filter(s => s.status === 'opted_out').length} icon={XCircleIcon} />
      </div>

      {/* Search and Filters */}
      <div className="mb-4">
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <SearchInput
              onSearch={setSearchQuery}
              placeholder="Search by phone or name..."
            />
          </div>
        </div>
      </div>

      {/* Subscribers Table */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="text-zinc-500 mt-2">Loading subscribers...</p>
          </div>
        ) : filteredSubscribers.length === 0 ? (
          <div className="text-center py-12 text-zinc-500">
            <UserPlusIcon className="w-12 h-12 mx-auto mb-2 text-zinc-400" />
            <p>No subscribers found</p>
            {searchQuery && (
              <p className="text-sm mt-1">Try adjusting your search query</p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-zinc-700 uppercase tracking-wider">
                    Phone
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-zinc-700 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-zinc-700 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-zinc-700 uppercase tracking-wider">
                    Created
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-zinc-700 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-zinc-200">
                {filteredSubscribers.map((subscriber) => (
                  <tr key={subscriber.phone_number} className="hover:bg-zinc-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-zinc-900">
                      {subscriber.phone_number}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-500">
                      {subscriber.name || "-"}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          subscriber.status === 'opted_in'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {subscriber.status === 'opted_in' ? 'Opted In' : 'Opted Out'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-500">
                      {new Date(subscriber.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <Button
                        size="sm"
                        variant="light"
                        onClick={() => handleToggleStatus(subscriber.phone_number, subscriber.status)}
                        className={
                          subscriber.status === 'opted_in'
                            ? 'text-red-600 hover:text-red-700'
                            : 'text-green-600 hover:text-green-700'
                        }
                      >
                        {subscriber.status === 'opted_in' ? 'Opt Out' : 'Opt In'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Subscriber Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 backdrop-blur-[1px]">
          <div className="bg-white rounded-xl shadow-xl p-6 max-w-md w-full mx-4">
            <h2 className="text-xl font-bold text-zinc-900 mb-4">Add Subscriber</h2>
            <form onSubmit={handleAddSubscriber}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-2">
                    Phone Number <span className="text-red-500">*</span>
                  </label>
                  <Input
                    name="phone"
                    type="tel"
                    value={newSubscriber.phone}
                    onChange={(e) => setNewSubscriber((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="+1234567890"
                    required
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-700 mb-2">
                    Name (Optional)
                  </label>
                  <Input
                    name="name"
                    type="text"
                    value={newSubscriber.name}
                    onChange={(e) => setNewSubscriber((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="John Doe"
                    className="w-full"
                  />
                </div>
              </div>
              <div className="mt-6 flex gap-4">
                <Button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white flex-1"
                  loading={adding || createSubscriberMutation.isPending}
                >
                  Add Subscriber
                </Button>
                <Button
                  type="button"
                  variant="bordered"
                  onClick={() => {
                    setShowAddModal(false);
                    setNewSubscriber({ phone: "", name: "" });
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
