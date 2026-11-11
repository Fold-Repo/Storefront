"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useWhatsAppNumbers, useConnectNumber, useUpdateNumberToken, useDeleteNumber, useExchangeFacebookToken } from "@/hooks/useWhatsApp";
import type { ConnectNumberInput } from "@/types/whatsapp";
import { useToast } from "@/hooks";
import { Button } from "@/components/ui";
import { ConnectNumberForm } from "@/components/whatsapp/ConnectNumberForm";
import { ConnectedNumbersList } from "@/components/whatsapp/ConnectedNumbersList";
import { WebhookInstructions } from "@/components/whatsapp/WebhookInstructions";
import { FacebookWhatsAppButton } from "@/components/whatsapp/FacebookWhatsAppButton";
import { ArrowLeftIcon, ChevronDownIcon, ChevronUpIcon, SparklesIcon } from "@heroicons/react/24/outline";
import Link from "next/link";

// Set to true once BSP/TP status is approved by Meta
const EMBEDDED_SIGNUP_ENABLED = false;

export default function ConnectWhatsAppPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();
  const businessId = user?.business_id;

  const { data: numbers, isLoading } = useWhatsAppNumbers(businessId || 0);
  const connectMutation = useConnectNumber(businessId || 0);
  const updateTokenMutation = useUpdateNumberToken(businessId || 0);
  const deleteMutation = useDeleteNumber(businessId || 0);
  const exchangeTokenMutation = useExchangeFacebookToken(businessId || 0);

  const [showInstructions, setShowInstructions] = useState(false);
  const [showEmbeddedSignup, setShowEmbeddedSignup] = useState(false);

  if (!businessId) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
          <p className="text-yellow-800">Please set up your business first to use WhatsApp Commerce.</p>
        </div>
      </div>
    );
  }

  // Handle Facebook OAuth success (ready for when BSP/TP is approved)
  const handleFacebookSuccess = async (data: { wabaId: string; phoneNumberId: string; tokenCode: string }) => {
    try {
      await exchangeTokenMutation.mutateAsync({
        token_code: data.tokenCode,
        waba_id: data.wabaId,
        phone_number_id: data.phoneNumberId,
      });
      showSuccess("WhatsApp number connected successfully via Facebook!");
      router.push("/dashboard/whatsapp");
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showError(message || "Failed to complete WhatsApp connection");
    }
  };

  // Handle Facebook OAuth error
  const handleFacebookError = (error: string) => {
    showError(error);
  };

  // Handle manual form connect
  const handleConnect = async (data: ConnectNumberInput) => {
    try {
      await connectMutation.mutateAsync(data);
      showSuccess("WhatsApp number connected successfully!");
      router.push("/dashboard/whatsapp");
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showError(message || "Failed to connect WhatsApp number");
    }
  };

  const handleUpdateToken = async (id: number, accessToken: string) => {
    try {
      await updateTokenMutation.mutateAsync({ id, accessToken });
      showSuccess("Access token updated successfully!");
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showError(message || "Failed to update access token");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to disconnect this WhatsApp number?")) return;

    try {
      await deleteMutation.mutateAsync(id);
      showSuccess("WhatsApp number disconnected successfully!");
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showError(message || "Failed to disconnect WhatsApp number");
    }
  };

  return (
    <div className="max-w-5xl mx-auto pb-20 p-6">
      {/* Header */}
      <div className="mb-8">
        <Link href="/dashboard/whatsapp" className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4">
          <ArrowLeftIcon className="w-5 h-5" />
          <span>Back to WhatsApp Commerce</span>
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Connect WhatsApp Number</h1>
        <p className="text-gray-600">Connect your WhatsApp Business number to start selling via WhatsApp</p>
      </div>

      {/* Instructions Toggle */}
      <div className="mb-6">
        <Button
          variant="light"
          onClick={() => setShowInstructions(!showInstructions)}
          className="text-blue-600"
        >
          {showInstructions ? "Hide" : "Show"} Setup Instructions
        </Button>
      </div>

      {showInstructions && (
        <div className="mb-8">
          <WebhookInstructions />
        </div>
      )}

      {/* Connected Numbers */}
      {numbers && numbers.length > 0 && (
        <div className="mb-8">
          <ConnectedNumbersList
            numbers={numbers}
            onUpdateToken={handleUpdateToken}
            onDelete={handleDelete}
            isLoading={updateTokenMutation.isPending || deleteMutation.isPending}
          />
        </div>
      )}

      {/* Connect Options */}
      <div className="space-y-6">
        {/* Primary: Manual Connect Form */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-2">
            {numbers && numbers.length > 0 ? "Connect Another Number" : "Connect Your First Number"}
          </h2>
          <p className="text-gray-600 text-sm mb-4">
            Enter your WhatsApp Business API credentials to connect your number
          </p>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-6">
            <p className="text-sm text-blue-800">
              <strong>Where to find credentials:</strong> Log into the{" "}
              <a
                href="https://business.facebook.com/settings/whatsapp-business-accounts"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-blue-900"
              >
                Meta Business Manager
              </a>
              {" → "}WhatsApp Accounts → your account → Settings. Your WABA ID, Phone Number ID, and Access Token are all available there.
            </p>
          </div>

          <ConnectNumberForm
            onSubmit={handleConnect}
            isLoading={connectMutation.isPending}
          />
        </div>

        {/* Secondary: Facebook OAuth (Coming Soon / BSP Required) */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 border-dashed">
          <button
            type="button"
            onClick={() => setShowEmbeddedSignup(!showEmbeddedSignup)}
            className="w-full flex items-center justify-between p-4 sm:p-6 text-left"
          >
            <div className="flex items-center gap-3">
              <div className="bg-blue-50 rounded-lg p-2">
                <SparklesIcon className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-medium text-gray-900">
                    Connect with Facebook
                  </h3>
                  <span className="text-xs font-medium bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                    {EMBEDDED_SIGNUP_ENABLED ? "Beta" : "Coming Soon"}
                  </span>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  One-click connection via Meta Embedded Signup
                </p>
              </div>
            </div>
            {showEmbeddedSignup ? (
              <ChevronUpIcon className="w-5 h-5 text-gray-400" />
            ) : (
              <ChevronDownIcon className="w-5 h-5 text-gray-400" />
            )}
          </button>

          {showEmbeddedSignup && (
            <div className="px-4 pb-4 sm:px-6 sm:pb-6 border-t border-gray-100 pt-4">
              {EMBEDDED_SIGNUP_ENABLED ? (
                <>
                  <FacebookWhatsAppButton
                    onSuccess={handleFacebookSuccess}
                    onError={handleFacebookError}
                    isLoading={exchangeTokenMutation.isPending}
                  />
                  <div className="mt-3 text-center">
                    <p className="text-xs text-gray-500">
                      You&apos;ll be redirected to Facebook to authenticate and select your WhatsApp Business Account
                    </p>
                  </div>
                </>
              ) : (
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
                  <p className="text-sm text-gray-600 mb-2">
                    <strong>Requires BSP/TP status from Meta.</strong>
                  </p>
                  <p className="text-xs text-gray-500">
                    This feature uses Meta&apos;s Embedded Signup which requires your app to be registered as a
                    Business Service Provider (BSP) or Technology Provider (TP). Use the manual form above for now.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
