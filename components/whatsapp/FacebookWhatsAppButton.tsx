"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui";
import { loadFacebookSdk, performWhatsAppSignup, isFacebookSdkReady } from "@/services/facebookSdk";

interface FacebookWhatsAppButtonProps {
    onSuccess: (data: { wabaId: string; phoneNumberId: string; tokenCode: string }) => void;
    onError: (error: string) => void;
    isLoading?: boolean;
    className?: string;
}

export const FacebookWhatsAppButton: React.FC<FacebookWhatsAppButtonProps> = ({
    onSuccess,
    onError,
    isLoading: externalLoading = false,
    className = "",
}) => {
    const [sdkReady, setSdkReady] = useState(false);
    const [sdkLoading, setSdkLoading] = useState(true);
    const [connecting, setConnecting] = useState(false);
    const [sdkError, setSdkError] = useState<string | null>(null);

    // Check if Meta App is configured
    const isConfigured = !!(
        process.env.NEXT_PUBLIC_META_APP_ID &&
        process.env.NEXT_PUBLIC_META_CONFIG_ID
    );

    // Load Facebook SDK on mount
    useEffect(() => {
        if (!isConfigured) {
            setSdkLoading(false);
            setSdkError("Meta App not configured. Please set up NEXT_PUBLIC_META_APP_ID and NEXT_PUBLIC_META_CONFIG_ID.");
            return;
        }

        loadFacebookSdk()
            .then(() => {
                setSdkReady(true);
                setSdkLoading(false);
            })
            .catch((error) => {
                console.error("[FacebookWhatsAppButton] SDK load error:", error);
                setSdkError(error.message || "Failed to load Facebook SDK");
                setSdkLoading(false);
            });
    }, [isConfigured]);

    const handleClick = async () => {
        if (!sdkReady || connecting || externalLoading) return;

        setConnecting(true);
        try {
            const result = await performWhatsAppSignup();

            if (!result.wabaId || !result.phoneNumberId) {
                throw new Error("Missing WhatsApp account information from signup");
            }

            onSuccess(result);
        } catch (error) {
            console.error("[FacebookWhatsAppButton] Signup error:", error);
            const message = error instanceof Error ? error.message : "WhatsApp signup failed";
            onError(message);
        } finally {
            setConnecting(false);
        }
    };

    // Show configuration error
    if (!isConfigured) {
        return (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <p className="text-sm text-yellow-800">
                    <strong>Configuration Required:</strong> Meta App credentials are not configured.
                    Please contact your administrator to set up Facebook OAuth integration.
                </p>
            </div>
        );
    }

    // Show SDK error
    if (sdkError) {
        return (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-sm text-red-800">
                    <strong>Error:</strong> {sdkError}
                </p>
                <button
                    onClick={() => window.location.reload()}
                    className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
                >
                    Retry
                </button>
            </div>
        );
    }

    const isDisabled = !sdkReady || sdkLoading || connecting || externalLoading;
    const isProcessing = sdkLoading || connecting || externalLoading;

    return (
        <Button
            type="button"
            onClick={handleClick}
            isDisabled={isDisabled}
            className={`w-full flex items-center justify-center gap-3 bg-[#1877F2] hover:bg-[#166FE5] text-white font-medium py-3 px-4 rounded-lg transition-colors ${className}`}
        >
            {/* Facebook Logo */}
            <svg
                viewBox="0 0 36 36"
                fill="currentColor"
                className="w-6 h-6"
            >
                <path d="M36 18C36 8.059 27.941 0 18 0S0 8.059 0 18c0 8.984 6.582 16.435 15.188 17.78v-12.58h-4.57V18h4.57v-3.978c0-4.511 2.686-7.003 6.796-7.003 1.969 0 4.027.352 4.027.352v4.43h-2.269c-2.235 0-2.93 1.387-2.93 2.81V18h4.992l-.798 5.2h-4.194V35.78C29.418 34.435 36 26.984 36 18" />
            </svg>

            {isProcessing ? (
                <span className="flex items-center gap-2">
                    <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    {sdkLoading ? "Loading..." : "Connecting..."}
                </span>
            ) : (
                <span>Connect with Facebook</span>
            )}
        </Button>
    );
};

export default FacebookWhatsAppButton;
