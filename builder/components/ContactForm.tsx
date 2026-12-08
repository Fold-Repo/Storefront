"use client";

import { useState, type FormEvent } from "react";
import { publicUrl } from "../catalogApi";
import { useCart } from "../commerce/CartProvider";

export interface ContactFormProps {
  heading: string;
  text: string;
  showPhone: boolean;
  buttonLabel: string;
  successMessage: string;
}

type Status = { kind: "idle" | "sending" | "sent" } | { kind: "error"; message: string };

const inputClass = "w-full border px-4 py-3 text-sm outline-none focus:ring-2";
const inputStyle = { borderColor: "rgba(0,0,0,0.15)", borderRadius: "var(--sf-radius)", background: "#fff", color: "#111" };

/**
 * Contact form section. On a live store it sends to the backend (which emails
 * the merchant and keeps the message in the builder's inbox); in the builder
 * canvas there is no store context, so it shows the form without sending.
 */
export function ContactForm({ heading, text, showPhone, buttonLabel, successMessage }: ContactFormProps) {
  const storefrontKey = useCart()?.storefrontKey ?? null;
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!storefrontKey) {
      setStatus({ kind: "error", message: "The form sends messages once the store is published." });
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? "").trim();
    setStatus({ kind: "sending" });
    try {
      const res = await fetch(publicUrl(storefrontKey, "/contact"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: value("name"),
          email: value("email"),
          phone: value("phone") || undefined,
          message: value("message"),
          company: value("company"),
          pagePath: window.location.pathname,
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        const message =
          res.status === 429 ? "You've sent a few messages already. Please try again in a few minutes." : json?.error || "Your message didn't send. Please try again.";
        setStatus({ kind: "error", message });
        return;
      }
      form.reset();
      setStatus({ kind: "sent" });
    } catch {
      setStatus({ kind: "error", message: "Your message didn't send. Check your connection and try again." });
    }
  }

  return (
    <section className="px-6 py-16">
      <div className="mx-auto max-w-xl">
        {heading ? <h2 className="text-3xl font-bold leading-tight">{heading}</h2> : null}
        {text ? <p className="mt-3 text-base" style={{ opacity: 0.8 }}>{text}</p> : null}

        {status.kind === "sent" ? (
          <p role="status" className="mt-8 border p-5 text-sm" style={{ borderColor: "var(--sf-primary)", borderRadius: "var(--sf-radius)" }}>
            {successMessage || "Thanks, your message has been sent."}
          </p>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-4" noValidate={false}>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Name</span>
                <input name="name" required maxLength={100} autoComplete="name" className={inputClass} style={inputStyle} />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Email</span>
                <input name="email" type="email" required maxLength={254} autoComplete="email" className={inputClass} style={inputStyle} />
              </label>
            </div>
            {showPhone ? (
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Phone (optional)</span>
                <input name="phone" type="tel" maxLength={40} autoComplete="tel" className={inputClass} style={inputStyle} />
              </label>
            ) : null}
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Message</span>
              <textarea name="message" required maxLength={5000} rows={5} className={inputClass} style={inputStyle} />
            </label>
            {/* Honeypot: hidden from people, filled in by spam bots. */}
            <label aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              Company
              <input name="company" tabIndex={-1} autoComplete="off" />
            </label>
            {status.kind === "error" ? (
              <p role="alert" className="text-sm" style={{ color: "#b91c1c" }}>
                {status.message}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={status.kind === "sending"}
              className="inline-flex items-center justify-center px-7 py-3 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
              style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)", borderRadius: "var(--sf-radius)" }}
            >
              {status.kind === "sending" ? "Sending…" : buttonLabel || "Send message"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
