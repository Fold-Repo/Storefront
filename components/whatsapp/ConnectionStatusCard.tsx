"use client";

import React from "react";
import Link from "next/link";
import { CheckCircleIcon, XCircleIcon } from "@heroicons/react/24/outline";

interface ConnectionStatusCardProps {
  connectedNumber?: {
    phone_number_id: string;
    display_phone: string;
    is_active: boolean;
  } | null;
  isConnected?: boolean;
}

export const ConnectionStatusCard: React.FC<ConnectionStatusCardProps> = ({
  connectedNumber,
  isConnected = false,
}) => {
  const connected = isConnected && !!connectedNumber;
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <div className={`rounded-xl p-2.5 ${connected ? "bg-emerald-50 text-emerald-600" : "bg-zinc-100 text-zinc-400"}`}>
          {connected ? <CheckCircleIcon className="h-6 w-6" /> : <XCircleIcon className="h-6 w-6" />}
        </div>
        <div>
          <p className="text-sm text-zinc-500">{connected ? "Connected number" : "WhatsApp not connected"}</p>
          <p className="text-lg font-semibold text-zinc-900">
            {connected ? connectedNumber!.display_phone : "Connect a number to start selling on WhatsApp"}
          </p>
        </div>
      </div>
      {!isConnected && (
        <Link
          href="/dashboard/whatsapp/connect"
          className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
        >
          Connect number
        </Link>
      )}
    </div>
  );
};
