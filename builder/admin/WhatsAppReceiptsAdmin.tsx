"use client";

import { useState, type FormEvent } from "react";
import { apiErrorMessage, merchantApi } from "../merchantApi";
import type { StorefrontSummary } from "../types";
import { card, fieldInput, primaryButton } from "./AdminShell";
import { useAuth } from "@/contexts/AuthContext";

/** The body the merchant's WhatsApp utility template should have; the server fills in the five values. */
const SAMPLE_TEMPLATE = "Hi {{1}}, an update on your {{3}} order #{{2}} ({{4}}): {{5}}";

/**
 * Order receipts on WhatsApp. WhatsApp only lets a business start a chat with
 * an approved template, so the merchant creates one in WhatsApp Manager and
 * enters its name here. Messages go only to shoppers who ask at checkout.
 */
export function WhatsAppReceipts({ storefront, onSaved }: { storefront: StorefrontSummary; onSaved: (s: StorefrontSummary) => void }) {
  const saved = storefront.whatsapp;
  const [receipts, setReceipts] = useState(Boolean(saved?.receipts));
  const [template, setTemplate] = useState(saved?.template ?? "");
  const [language, setLanguage] = useState(saved?.language ?? "en_GB");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const { token } = useAuth();

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const next = await merchantApi.saveWhatsAppSettings(storefront.id, {
        receipts,
        template: template.trim() || null,
        language: language.trim(),
      });
      await merchantApi.refreshLiveStore(storefront.id, token);
      onSaved(next);
      setMessage({
        ok: true,
        text: receipts ? "Saved. Checkout now offers order updates on WhatsApp." : "Saved. WhatsApp updates are off.",
      });
    } catch (err) {
      setMessage({ ok: false, text: apiErrorMessage(err, "Could not save") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className={card}>
      <h2 className="mb-1 text-lg font-semibold">WhatsApp order updates</h2>
      <p className="mb-4 text-sm text-gray-500">
        Shoppers can tick a box at checkout to get their receipt and delivery updates on WhatsApp, from your connected WhatsApp number.
      </p>
      <label className="mb-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={receipts} onChange={e => setReceipts(e.target.checked)} />
        Offer WhatsApp updates at checkout
      </label>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="block text-sm md:col-span-2">
          <span className="mb-1 block text-gray-600">Template name</span>
          <input
            className={`${fieldInput} font-mono`}
            value={template}
            onChange={e => setTemplate(e.target.value)}
            required={receipts}
            maxLength={512}
            pattern="[a-z0-9_]+"
            placeholder="order_update"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-gray-600">Template language</span>
          <input
            className={`${fieldInput} font-mono`}
            value={language}
            onChange={e => setLanguage(e.target.value)}
            required
            maxLength={6}
          />
        </label>
      </div>
      <div className="mt-4 rounded border bg-gray-50 p-4 text-sm text-gray-600">
        <p className="mb-2">
          In WhatsApp Manager, create a <strong>Utility</strong> template with this body, then enter its name and language above once Meta
          approves it:
        </p>
        <p className="mb-2 rounded bg-white p-2 font-mono text-xs text-gray-800">{SAMPLE_TEMPLATE}</p>
        <p className="text-xs">
          {"{{1}}"} first name, {"{{2}}"} order number, {"{{3}}"} store name, {"{{4}}"} order total, {"{{5}}"} what happened (placed, paid,
          shipped, cancelled or refunded). WhatsApp charges per message; check your rates in WhatsApp Manager.
        </p>
      </div>
      {message ? (
        <p role={message.ok ? "status" : "alert"} className={`mt-4 text-sm ${message.ok ? "text-green-700" : "text-red-700"}`}>
          {message.text}
        </p>
      ) : null}
      <button type="submit" className={`${primaryButton} mt-4`} disabled={saving}>
        {saving ? "Saving…" : "Save WhatsApp settings"}
      </button>
    </form>
  );
}
