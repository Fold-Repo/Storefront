"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Badge, type BadgeTone } from "@/components/dashboard/ui";
import { apiErrorMessage, merchantApi } from "../merchantApi";
import { storefrontUrl } from "../storefrontUrl";
import type { DomainStatus, StoreDomain, StorefrontSummary } from "../types";
import { button, card, fieldInput, primaryButton } from "./AdminShell";
import { useAuth } from "@/contexts/AuthContext";

const POLL_MS = 15_000;

const STATUS: Record<DomainStatus, { label: string; tone: BadgeTone }> = {
  none: { label: "Not connected", tone: "neutral" },
  pending: { label: "Waiting for DNS", tone: "amber" },
  active: { label: "Live", tone: "green" },
  failed: { label: "Needs attention", tone: "red" },
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="shrink-0 rounded-md border border-zinc-200 px-2 py-0.5 text-xs text-zinc-600 hover:bg-zinc-50"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/**
 * The store's own domain: connect one, see the DNS records to add at the
 * domain's registrar, follow verification (polled while pending), and remove it.
 */
export function DomainAdmin({
  storefront,
  onChanged,
}: {
  storefront: StorefrontSummary;
  onChanged: (s: StorefrontSummary) => void;
}) {
  const [domain, setDomain] = useState<StoreDomain | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastStatus = useRef<DomainStatus | null>(null);
  const lastDomain = useRef<string | null>(null);
  const { token } = useAuth();

  const freeAddress = storefrontUrl({ handle: storefront.handle, customDomain: null }, "/").replace(/\/$/, "");

  const apply = useCallback(
    async (next: StoreDomain) => {
      setDomain(next);
      // When the domain goes live or away: drop the live store's cached responses for it,
      // and reload the store (its header shows the live address).
      if (lastStatus.current !== null && lastStatus.current !== next.status) {
        const affected = [lastDomain.current, next.domain].filter((d): d is string => Boolean(d));
        await merchantApi.refreshLiveStore(storefront.id, token, Array.from(new Set(affected)));
        const fresh = await merchantApi.getStorefront(storefront.id).catch(() => null);
        if (fresh) onChanged(fresh);
      }
      lastStatus.current = next.status;
      lastDomain.current = next.domain;
    },
    [onChanged, storefront.id, token],
  );

  const refresh = useCallback(async () => {
    try {
      await apply(await merchantApi.getDomain(storefront.id));
      setError(null);
    } catch (e) {
      setError(apiErrorMessage(e, "Could not load the domain"));
    }
  }, [apply, storefront.id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // While Cloudflare is verifying, check again every few seconds (the server rate-limits real checks).
  useEffect(() => {
    if (domain?.status !== "pending") return;
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [domain?.status, refresh]);

  const connect = async (e: FormEvent) => {
    e.preventDefault();
    const value = input.trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
    if (!value) return setError("Enter your domain, for example www.yourshop.com");
    setBusy(true);
    setError(null);
    try {
      await apply(await merchantApi.connectDomain(storefront.id, value));
      setInput("");
    } catch (err) {
      setError(apiErrorMessage(err, "Could not connect the domain"));
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    if (!domain?.domain) return;
    if (!window.confirm(`Remove ${domain.domain}? Shoppers will only reach your store at ${freeAddress.replace(/^https?:\/\//, "")}.`)) return;
    setBusy(true);
    setError(null);
    try {
      await apply(await merchantApi.disconnectDomain(storefront.id));
    } catch (err) {
      setError(apiErrorMessage(err, "Could not remove the domain"));
    } finally {
      setBusy(false);
    }
  };

  if (!domain) {
    return error ? <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : <p className="text-sm text-zinc-500">Loading…</p>;
  }

  const status = STATUS[domain.status];

  return (
    <div className="max-w-3xl space-y-6">
      <section className={card}>
        <h2 className="text-base font-semibold text-zinc-900">Free store address</h2>
        <p className="mt-1 text-sm text-zinc-600">
          Your store is always available at{" "}
          <a href={freeAddress} target="_blank" rel="noreferrer" className="font-mono text-[13px] text-blue-700 underline">
            {freeAddress.replace(/^https?:\/\//, "")}
          </a>
          , even after you connect your own domain.
        </p>
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">Your own domain</h2>
            <p className="mt-1 text-sm text-zinc-600">Use a domain you already own, such as www.yourshop.com. We set up its security certificate for you.</p>
          </div>
          <Badge tone={status.tone} dot>
            {status.label}
          </Badge>
        </div>

        {error ? <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

        {!domain.available ? (
          <p className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-600">
            Connecting your own domain isn&apos;t switched on yet. Your store is still live at its free address.
          </p>
        ) : domain.status === "none" ? (
          <form onSubmit={connect} className="mt-4 space-y-3">
            <label className="block text-sm">
              <span className="mb-1 block text-zinc-600">Domain</span>
              <input
                className={fieldInput}
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="www.yourshop.com"
                autoComplete="off"
                spellCheck={false}
                inputMode="url"
              />
            </label>
            <p className="text-xs text-zinc-500">
              We recommend the www version. Most domain providers can forward yourshop.com to www.yourshop.com for free.
            </p>
            <button type="submit" className={primaryButton} disabled={busy}>
              {busy ? "Connecting…" : "Connect domain"}
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-4">
            <p className="text-sm">
              <span className="text-zinc-600">Domain: </span>
              {domain.status === "active" ? (
                <a href={`https://${domain.domain}`} target="_blank" rel="noreferrer" className="font-mono text-[13px] text-blue-700 underline">
                  {domain.domain}
                </a>
              ) : (
                <span className="font-mono text-[13px]">{domain.domain}</span>
              )}
            </p>

            {domain.status === "active" ? (
              <p className="text-sm text-zinc-600">Your store is live on this domain with a secure (https) connection.</p>
            ) : null}

            {domain.records.length ? (
              <div className="space-y-3">
                <p className="text-sm text-zinc-700">
                  Sign in where you bought the domain (for example GoDaddy, Namecheap or 123-reg), open its DNS settings and add{" "}
                  {domain.records.length > 1 ? "these records" : "this record"}:
                </p>
                <div className="overflow-x-auto rounded-lg border border-zinc-200">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
                      <tr>
                        <th className="px-3 py-2 font-medium">Type</th>
                        <th className="px-3 py-2 font-medium">Name / host</th>
                        <th className="px-3 py-2 font-medium">Value / points to</th>
                      </tr>
                    </thead>
                    <tbody>
                      {domain.records.map(r => (
                        <tr key={`${r.type}-${r.name}`} className="border-t border-zinc-100 align-top">
                          <td className="px-3 py-2 font-mono text-[13px]">{r.type}</td>
                          <td className="px-3 py-2">
                            <span className="flex items-start gap-2">
                              <span className="break-all font-mono text-[13px]">{r.name}</span>
                              <CopyButton text={r.name} />
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <span className="flex items-start gap-2">
                              <span className="break-all font-mono text-[13px]">{r.value}</span>
                              <CopyButton text={r.value} />
                            </span>
                            {r.note ? <span className="mt-1 block text-xs text-zinc-500">{r.note}</span> : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-zinc-500">
                  Some providers want only the first part of the name (for example <span className="font-mono">www</span> instead of the full domain).
                  DNS changes usually show up within an hour, sometimes up to 24 hours. This page checks automatically.
                </p>
              </div>
            ) : null}

            {domain.message && domain.status !== "active" ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{domain.message}</p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              {domain.status === "pending" ? (
                <button type="button" className={button} disabled={busy} onClick={() => void refresh()}>
                  Check now
                </button>
              ) : null}
              <button type="button" className={button} disabled={busy} onClick={() => void disconnect()}>
                {domain.status === "active" ? "Remove domain" : "Cancel and remove"}
              </button>
              {domain.checkedAt ? (
                <span className="text-xs text-zinc-500">Last checked {new Date(domain.checkedAt).toLocaleTimeString()}</span>
              ) : null}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
