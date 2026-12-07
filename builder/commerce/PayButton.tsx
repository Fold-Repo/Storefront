"use client";

import { useState } from "react";
import { startCardPayment } from "./cartApi";

/** Starts (or resumes) card payment for an unpaid order. */
export function PayButton({ storefrontKey, orderToken, label }: { storefrontKey: string; orderToken: string; label: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await startCardPayment(storefrontKey, orderToken);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Could not open the payment page");
            setBusy(false);
          }
        }}
        className="px-6 py-3 font-semibold disabled:opacity-50"
        style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)", borderRadius: "var(--sf-radius)" }}
      >
        {busy ? "Opening payment…" : label}
      </button>
      {error ? (
        <p role="alert" className="text-sm font-medium text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
