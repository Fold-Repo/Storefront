"use client";

import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { formatPrice } from "../catalogApi";
import { DEFAULT_DELIVERY } from "../commerce/defaults";
import { COUNTRY_CODES, countryName } from "../commerce/countries";
import { apiErrorMessage, merchantApi } from "../merchantApi";
import type { DeliveryMethod, DiscountCode, SignInMethod, StorefrontSummary, TaxSettings } from "../types";
import { button, card, fieldInput, primaryButton } from "./AdminShell";
import { WhatsAppReceipts } from "./WhatsAppReceiptsAdmin";
import { useAuth } from "@/contexts/AuthContext";

const MAX_DELIVERY = 6;

/** Delivery option as edited: numbers and the country list stay text until saved. */
interface DeliveryDraft {
  key: string;
  id: string;
  label: string;
  price: string;
  requiresAddress: boolean;
  countries: string;
  freeOver: string;
}

const toDraft = (m: DeliveryMethod, i: number): DeliveryDraft => ({
  key: `${m.id}-${i}`,
  id: m.id,
  label: m.label,
  price: String(m.price),
  requiresAddress: m.requiresAddress,
  countries: (m.countries ?? []).join(", "),
  freeOver: m.freeOver === null || m.freeOver === undefined ? "" : String(m.freeOver),
});

const parseCountries = (text: string) =>
  text
    .split(/[\s,]+/)
    .map(c => c.trim().toUpperCase())
    .filter(Boolean);

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-gray-600">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-gray-500">{hint}</span> : null}
    </label>
  );
}

export function CheckoutSettingsAdmin({
  storefront,
  onSaved,
}: {
  storefront: StorefrontSummary;
  onSaved: (s: StorefrontSummary) => void;
}) {
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Checkout settings</h1>
      <DeliveryAndTax storefront={storefront} onSaved={onSaved} />
      <Discounts storefront={storefront} />
      <WhatsAppReceipts storefront={storefront} onSaved={onSaved} />
      {storefront.accounts ? <CustomerSignIn storefront={storefront} onSaved={onSaved} /> : null}
    </div>
  );
}

const SIGN_IN_OPTIONS: { id: SignInMethod; label: string; hint: string }[] = [
  {
    id: "code",
    label: "Email code (recommended)",
    hint: "Shoppers get a one-time code and link by email. No passwords to forget or reset; the first sign-in creates the account.",
  },
  { id: "both", label: "Email code or password", hint: "Shoppers choose. Good when you already have customers with passwords." },
  { id: "password", label: "Password only", hint: "Shoppers create an account with a password and reset it by email." },
];

/** How shoppers sign in to their account on this store. */
function CustomerSignIn({ storefront, onSaved }: { storefront: StorefrontSummary; onSaved: (s: StorefrontSummary) => void }) {
  const [method, setMethod] = useState<SignInMethod>(storefront.signIn ?? "both");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const { token } = useAuth();
  const name = useId();

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const saved = await merchantApi.saveSignInMethod(storefront.id, method);
      await merchantApi.refreshLiveStore(storefront.id, token);
      onSaved(saved);
      setMessage({ ok: true, text: "Saved. Your store's account page uses this now." });
    } catch (err) {
      setMessage({ ok: false, text: apiErrorMessage(err, "Could not save") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className={card}>
      <h2 className="mb-1 text-lg font-semibold">Customer sign-in</h2>
      <p className="mb-4 text-sm text-gray-600">How shoppers sign in to see their orders and saved addresses.</p>
      <fieldset className="space-y-3">
        <legend className="sr-only">Sign-in method</legend>
        {SIGN_IN_OPTIONS.map(o => (
          <label key={o.id} className="flex items-start gap-3 text-sm">
            <input type="radio" name={name} className="mt-1" checked={method === o.id} onChange={() => setMethod(o.id)} />
            <span>
              <span className="block font-medium">{o.label}</span>
              <span className="block text-gray-500">{o.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="mt-4 flex items-center gap-3">
        <button type="submit" className={primaryButton} disabled={saving || method === (storefront.signIn ?? "both")}>
          {saving ? "Saving…" : "Save"}
        </button>
        {message ? (
          <span role="status" className={`text-sm ${message.ok ? "text-green-700" : "text-red-700"}`}>
            {message.text}
          </span>
        ) : null}
      </div>
    </form>
  );
}

function DeliveryAndTax({ storefront, onSaved }: { storefront: StorefrontSummary; onSaved: (s: StorefrontSummary) => void }) {
  const initial = storefront.checkout?.deliveryMethods?.length ? storefront.checkout.deliveryMethods : DEFAULT_DELIVERY;
  const [rows, setRows] = useState<DeliveryDraft[]>(() => initial.map(toDraft));
  const savedTax = storefront.checkout?.tax ?? null;
  const [taxOn, setTaxOn] = useState(Boolean(savedTax));
  const [tax, setTax] = useState({
    rate: String(savedTax?.rate ?? 20),
    included: savedTax?.included ?? true,
    label: savedTax?.label ?? "VAT",
    shipping: savedTax?.shipping ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const { token } = useAuth();
  const money = (n: number) => formatPrice(n, storefront.currency);

  const update = (key: string, patch: Partial<DeliveryDraft>) => setRows(rs => rs.map(r => (r.key === key ? { ...r, ...patch } : r)));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const unknown = rows.flatMap(r => parseCountries(r.countries)).filter(c => !COUNTRY_CODES.includes(c));
    if (unknown.length) {
      setMessage({ ok: false, text: `Unknown country code: ${unknown.join(", ")}. Use two-letter codes such as GB, IE, NG.` });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const deliveryMethods: DeliveryMethod[] = rows.map(r => ({
        id: r.id,
        label: r.label,
        price: Number(r.price || 0),
        requiresAddress: r.requiresAddress,
        countries: r.requiresAddress ? parseCountries(r.countries) : [],
        freeOver: r.freeOver.trim() === "" ? null : Number(r.freeOver),
      }));
      const taxSettings: TaxSettings | null = taxOn
        ? { rate: Number(tax.rate), included: tax.included, label: tax.label, shipping: tax.shipping }
        : null;
      const saved = await merchantApi.saveCheckoutSettings(storefront.id, { deliveryMethods, tax: taxSettings });
      // The live store caches its settings; clear it so checkout shows the change now.
      await merchantApi.refreshLiveStore(storefront.id, token);
      onSaved(saved);
      setRows((saved.checkout?.deliveryMethods ?? deliveryMethods).map(toDraft));
      setMessage({ ok: true, text: "Saved. Your store uses these at checkout straight away." });
    } catch (err) {
      setMessage({ ok: false, text: apiErrorMessage(err, "Could not save") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-6">
      <section className={card}>
        <h2 className="mb-1 text-lg font-semibold">Delivery options</h2>
        <p className="mb-4 text-sm text-gray-500">
          Shoppers pick one at checkout. Limit an option to some countries with their two-letter codes (e.g. GB, IE); leave it empty for
          everywhere.
        </p>
        <div className="space-y-4">
          {rows.map((r, i) => {
            const codes = parseCountries(r.countries);
            return (
              <fieldset key={r.key} className="grid gap-3 rounded border p-4 md:grid-cols-6">
                <legend className="px-1 text-xs text-gray-500">Option {i + 1}</legend>
                <div className="md:col-span-2">
                  <Field label="Name">
                    <input className={fieldInput} value={r.label} required maxLength={60} onChange={e => update(r.key, { label: e.target.value })} />
                  </Field>
                </div>
                <Field label="Type">
                  <select
                    className={fieldInput}
                    value={r.requiresAddress ? "delivery" : "collection"}
                    onChange={e => update(r.key, { requiresAddress: e.target.value === "delivery" })}
                  >
                    <option value="delivery">Delivery</option>
                    <option value="collection">Collection</option>
                  </select>
                </Field>
                <Field label={`Price (${storefront.currency ?? ""})`}>
                  <input
                    className={fieldInput}
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={r.price}
                    onChange={e => update(r.key, { price: e.target.value })}
                  />
                </Field>
                <Field label="Free over" hint={r.freeOver ? `Free from ${money(Number(r.freeOver))}` : "Optional"}>
                  <input
                    className={fieldInput}
                    type="number"
                    min={0}
                    step="0.01"
                    value={r.freeOver}
                    onChange={e => update(r.key, { freeOver: e.target.value })}
                  />
                </Field>
                <div className="flex items-end">
                  <button
                    type="button"
                    className={`${button} w-full text-red-700`}
                    disabled={rows.length <= 1}
                    onClick={() => setRows(rs => rs.filter(x => x.key !== r.key))}
                  >
                    Remove
                  </button>
                </div>
                {r.requiresAddress ? (
                  <div className="md:col-span-6">
                    <Field
                      label="Countries"
                      hint={codes.length ? codes.map(c => (COUNTRY_CODES.includes(c) ? countryName(c) : `${c} (unknown)`)).join(", ") : "Everywhere"}
                    >
                      <input
                        className={fieldInput}
                        value={r.countries}
                        placeholder="Everywhere"
                        onChange={e => update(r.key, { countries: e.target.value })}
                      />
                    </Field>
                  </div>
                ) : null}
              </fieldset>
            );
          })}
        </div>
        <button
          type="button"
          className={`${button} mt-4`}
          disabled={rows.length >= MAX_DELIVERY}
          onClick={() =>
            setRows(rs => [
              ...rs,
              { key: `new-${Date.now()}`, id: "", label: "", price: "0", requiresAddress: true, countries: "", freeOver: "" },
            ])
          }
        >
          Add option
        </button>
      </section>

      <section className={card}>
        <h2 className="mb-1 text-lg font-semibold">Tax</h2>
        <label className="mb-4 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={taxOn} onChange={e => setTaxOn(e.target.checked)} />
          Charge tax on online orders
        </label>
        {taxOn ? (
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Name shown to shoppers">
              <input className={fieldInput} value={tax.label} maxLength={30} onChange={e => setTax(t => ({ ...t, label: e.target.value }))} />
            </Field>
            <Field label="Rate (%)">
              <input
                className={fieldInput}
                type="number"
                min={0.01}
                max={50}
                step="0.01"
                required
                value={tax.rate}
                onChange={e => setTax(t => ({ ...t, rate: e.target.value }))}
              />
            </Field>
            <Field label="Your prices">
              <select
                className={fieldInput}
                value={tax.included ? "included" : "added"}
                onChange={e => setTax(t => ({ ...t, included: e.target.value === "included" }))}
              >
                <option value="included">Already include tax</option>
                <option value="added">Don&apos;t include tax (added at checkout)</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm md:col-span-3">
              <input type="checkbox" checked={tax.shipping} onChange={e => setTax(t => ({ ...t, shipping: e.target.checked }))} />
              Delivery is taxed too
            </label>
          </div>
        ) : (
          <p className="text-sm text-gray-500">No tax is shown or added at checkout.</p>
        )}
      </section>

      <div className="flex items-center gap-3">
        <button type="submit" className={primaryButton} disabled={saving}>
          {saving ? "Saving…" : "Save delivery and tax"}
        </button>
        {message ? (
          <p role="status" className={`text-sm ${message.ok ? "text-green-700" : "text-red-700"}`}>
            {message.text}
          </p>
        ) : null}
      </div>
    </form>
  );
}

function describe(d: DiscountCode, currency: string | null) {
  const off = d.type === "percent" ? `${d.value}% off` : `${formatPrice(d.value, currency)} off`;
  const parts = [off];
  if (d.minSubtotal) parts.push(`orders over ${formatPrice(d.minSubtotal, currency)}`);
  if (d.endsAt) parts.push(`until ${new Date(d.endsAt).toLocaleDateString()}`);
  return parts.join(" · ");
}

function Discounts({ storefront }: { storefront: StorefrontSummary }) {
  const [codes, setCodes] = useState<DiscountCode[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | "new" | null>(null);
  const formId = useId();

  useEffect(() => {
    merchantApi
      .listDiscounts(storefront.id)
      .then(setCodes)
      .catch(e => setError(apiErrorMessage(e, "Could not load discount codes")));
  }, [storefront.id]);

  const create = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const get = (k: string) => String(form.get(k) ?? "").trim();
    setBusy("new");
    setError(null);
    try {
      const created = await merchantApi.createDiscount(storefront.id, {
        code: get("code"),
        type: get("type") as DiscountCode["type"],
        value: Number(get("value")),
        minSubtotal: get("minSubtotal") ? Number(get("minSubtotal")) : null,
        usageLimit: get("usageLimit") ? Number(get("usageLimit")) : null,
        // The end date is inclusive: the code works until the end of that day.
        endsAt: get("endsAt") ? new Date(`${get("endsAt")}T23:59:59`).toISOString() : null,
      });
      setCodes(list => [created, ...(list ?? [])]);
      formEl.reset();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not create the code"));
    } finally {
      setBusy(null);
    }
  };

  const toggle = async (d: DiscountCode) => {
    setBusy(d.id);
    setError(null);
    try {
      const updated = await merchantApi.updateDiscount(storefront.id, d.id, { active: !d.active });
      setCodes(list => list?.map(x => (x.id === d.id ? updated : x)) ?? null);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not update the code"));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (d: DiscountCode) => {
    if (!window.confirm(`Delete code ${d.code}? Shoppers can no longer use it.`)) return;
    setBusy(d.id);
    setError(null);
    try {
      await merchantApi.deleteDiscount(storefront.id, d.id);
      setCodes(list => list?.filter(x => x.id !== d.id) ?? null);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not delete the code"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className={card}>
      <h2 className="mb-1 text-lg font-semibold">Discount codes</h2>
      <p className="mb-4 text-sm text-gray-500">Shoppers enter a code in their cart or at checkout.</p>
      {error ? (
        <p role="alert" className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {codes === null ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : codes.length === 0 ? (
        <p className="text-sm text-gray-500">No codes yet.</p>
      ) : (
        <ul className="mb-6 divide-y rounded border">
          {codes.map(d => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span className="font-mono font-semibold">{d.code}</span>
              <span className="text-gray-600">{describe(d, storefront.currency)}</span>
              <span className="text-gray-500">
                Used {d.usedCount}
                {d.usageLimit ? ` of ${d.usageLimit}` : ""}
              </span>
              <span className={`rounded px-2 py-0.5 text-xs ${d.active ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"}`}>
                {d.active ? "Active" : "Off"}
              </span>
              <span className="ml-auto flex gap-2">
                <button type="button" className={button} disabled={busy !== null} onClick={() => toggle(d)}>
                  {d.active ? "Turn off" : "Turn on"}
                </button>
                <button type="button" className={`${button} text-red-700`} disabled={busy !== null} onClick={() => remove(d)}>
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <form id={formId} onSubmit={create} className="grid gap-3 rounded border bg-gray-50 p-4 md:grid-cols-6">
        <p className="text-sm font-medium md:col-span-6">New code</p>
        <div className="md:col-span-2">
          <Field label="Code">
            <input name="code" className={`${fieldInput} uppercase`} required minLength={3} maxLength={32} pattern="[A-Za-z0-9_\-]+" placeholder="SUMMER10" />
          </Field>
        </div>
        <Field label="Type">
          <select name="type" className={fieldInput} defaultValue="percent">
            <option value="percent">% off</option>
            <option value="fixed">Amount off</option>
          </select>
        </Field>
        <Field label="Value">
          <input name="value" className={fieldInput} type="number" min={0.01} step="0.01" required />
        </Field>
        <Field label="Minimum order">
          <input name="minSubtotal" className={fieldInput} type="number" min={0} step="0.01" placeholder="None" />
        </Field>
        <Field label="Uses allowed">
          <input name="usageLimit" className={fieldInput} type="number" min={1} step={1} placeholder="Unlimited" />
        </Field>
        <div className="md:col-span-2">
          <Field label="Last day (optional)">
            <input name="endsAt" className={fieldInput} type="date" />
          </Field>
        </div>
        <div className="flex items-end md:col-span-4">
          <button type="submit" className={primaryButton} disabled={busy !== null}>
            {busy === "new" ? "Creating…" : "Create code"}
          </button>
        </div>
      </form>
    </section>
  );
}
