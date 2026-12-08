"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { formatPrice } from "../../catalogApi";
import type { SavedAddress, ShopperAccount, ShopperOrderSummary, SignInMethod } from "../../types";
import { countryName, countryOptions } from "../countries";
import { safeNext, shopperApi, useShopper } from "../shopperApi";

const fieldStyle = {
  borderColor: "var(--sf-border)",
  borderRadius: "var(--sf-radius)",
};
const inputClass = "h-11 w-full border bg-transparent px-3";
const primaryButton = {
  background: "var(--sf-primary)",
  color: "var(--sf-primary-contrast)",
  borderRadius: "var(--sf-radius)",
};
const muted = { color: "var(--sf-muted)" };

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hint ? (
        <span className="mt-1 block text-xs" style={muted}>
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function SubmitButton({ busy, children, busyText }: { busy: boolean; children: ReactNode; busyText: string }) {
  return (
    <button type="submit" disabled={busy} className="w-full py-3 font-semibold disabled:opacity-50" style={primaryButton}>
      {busy ? busyText : children}
    </button>
  );
}

function Notice({ tone, children }: { tone: "error" | "ok"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`text-sm font-medium ${tone === "error" ? "text-red-600" : "text-green-700"}`}
    >
      {children}
    </p>
  );
}

const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/** Runs a form action with busy/error state. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const run = async (fn: () => Promise<string | void>, fallback = "Something went wrong") => {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const ok = await fn();
      if (ok) setDone(ok);
    } catch (e) {
      setError(message(e, fallback));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, done, run };
}

const formValues = (e: FormEvent<HTMLFormElement>) => {
  const form = new FormData(e.currentTarget);
  return (name: string) => String(form.get(name) ?? "");
};

// ---------- Signed out ----------

type Session = { token: string; customer: ShopperAccount };

/** Email → one-time code. The first sign-in creates the account; no password needed. */
function CodeSignIn({
  storefrontKey,
  storeName,
  onSession,
  onUsePassword,
}: {
  storefrontKey: string;
  storeName: string;
  onSession: (s: Session) => void;
  /** Shown when the store also allows passwords. */
  onUsePassword?: () => void;
}) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const action = useAction();

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(w => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const send = (to: string) =>
    action.run(async () => {
      const { resendAfterSeconds } = await shopperApi.requestCode(storefrontKey, to);
      setSentTo(to);
      setWait(resendAfterSeconds);
    });

  const verify = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = formValues(e)("code").replace(/\s+/g, "");
    void action.run(async () => onSession(await shopperApi.verifyCode(storefrontKey, { email: sentTo ?? "", code })));
  };

  return (
    <div className="mx-auto max-w-md px-6 py-12">
      <h1 className="mb-2 text-3xl font-bold">{sentTo ? "Check your email" : "Your account"}</h1>
      <p className="mb-6 text-sm" style={muted}>
        {sentTo
          ? `We sent a 6-digit code to ${sentTo}. Enter it below, or tap the link in the email. It works for 10 minutes.`
          : `Sign in to ${storeName} to see your orders and check out faster. We'll email you a code, so there's no password to remember. New here? This creates your account.`}
      </p>
      {sentTo ? (
        <form key="code" onSubmit={verify} className="space-y-4">
          <Field label="Sign-in code">
            <input
              name="code"
              required
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\s*\d{3}\s?\d{3}\s*"
              maxLength={8}
              placeholder="123456"
              className={`${inputClass} text-center font-mono text-2xl tracking-[0.4em]`}
              style={fieldStyle}
            />
          </Field>
          {action.error ? <Notice tone="error">{action.error}</Notice> : null}
          <SubmitButton busy={action.busy} busyText="Checking…">
            Sign in
          </SubmitButton>
          <p className="flex flex-wrap justify-between gap-2 text-sm">
            <button
              type="button"
              className="underline disabled:no-underline disabled:opacity-60"
              disabled={wait > 0 || action.busy}
              onClick={() => void send(sentTo)}
            >
              {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
            </button>
            <button type="button" className="underline" onClick={() => setSentTo(null)}>
              Use a different email
            </button>
          </p>
        </form>
      ) : (
        <form
          key="email"
          onSubmit={e => {
            e.preventDefault();
            void send(email.trim());
          }}
          className="space-y-4"
        >
          <Field label="Email">
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              maxLength={254}
              value={email}
              onChange={e => setEmail(e.target.value)}
              className={inputClass}
              style={fieldStyle}
            />
          </Field>
          {action.error ? <Notice tone="error">{action.error}</Notice> : null}
          <SubmitButton busy={action.busy} busyText="Sending…">
            Email me a sign-in code
          </SubmitButton>
        </form>
      )}
      {onUsePassword && !sentTo ? (
        <p className="mt-4 text-center text-sm">
          <button type="button" className="underline" onClick={onUsePassword}>
            Sign in with a password instead
          </button>
        </p>
      ) : null}
    </div>
  );
}

/** Signs in from the one-click link in the code email (/account?signin=…). */
function LinkSignIn({
  storefrontKey,
  token,
  onSession,
  onFailed,
}: {
  storefrontKey: string;
  token: string;
  onSession: (s: Session) => void;
  onFailed: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // The token works once: take it out of the address bar and history.
    const url = new URL(window.location.href);
    url.searchParams.delete("signin");
    window.history.replaceState(null, "", url.toString());
    shopperApi.verifyCode(storefrontKey, { token }).then(onSession, e => setError(message(e, "This sign-in link didn't work")));
  }, [storefrontKey, token, onSession]);

  return (
    <div className="mx-auto max-w-md px-6 py-12">
      {error ? (
        <>
          <h1 className="mb-3 text-2xl font-bold">That link didn&apos;t work</h1>
          <Notice tone="error">{error}</Notice>
          <button type="button" className="mt-6 w-full py-3 font-semibold" style={primaryButton} onClick={onFailed}>
            Get a new code
          </button>
        </>
      ) : (
        <p style={muted}>Signing you in…</p>
      )}
    </div>
  );
}

function SignInPanel({
  storefrontKey,
  storeName,
  onSession,
  method = "password",
  linkToken,
}: {
  storefrontKey: string;
  storeName: string;
  onSession: (s: Session) => void;
  method?: SignInMethod;
  linkToken?: string;
}) {
  const [usePassword, setUsePassword] = useState(method === "password");
  const [link, setLink] = useState(method !== "password" ? linkToken : undefined);
  if (link) return <LinkSignIn storefrontKey={storefrontKey} token={link} onSession={onSession} onFailed={() => setLink(undefined)} />;
  if (!usePassword) {
    return (
      <CodeSignIn
        storefrontKey={storefrontKey}
        storeName={storeName}
        onSession={onSession}
        onUsePassword={method === "both" ? () => setUsePassword(true) : undefined}
      />
    );
  }
  return (
    <PasswordSignIn
      storefrontKey={storefrontKey}
      storeName={storeName}
      onSession={onSession}
      onUseCode={method === "both" ? () => setUsePassword(false) : undefined}
    />
  );
}

function PasswordSignIn({
  storefrontKey,
  storeName,
  onSession,
  onUseCode,
}: {
  storefrontKey: string;
  storeName: string;
  onSession: (s: Session) => void;
  onUseCode?: () => void;
}) {
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const action = useAction();

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const get = formValues(e);
    void action.run(async () => {
      if (mode === "forgot") {
        await shopperApi.requestReset(storefrontKey, get("email").trim());
        return "If there's an account with that email, we've sent a link to reset the password. It works for one hour.";
      }
      const session =
        mode === "login"
          ? await shopperApi.login(storefrontKey, {
              email: get("email").trim(),
              password: get("password"),
            })
          : await shopperApi.register(storefrontKey, {
              name: get("name").trim(),
              email: get("email").trim(),
              phone: get("phone").trim() || undefined,
              password: get("password"),
            });
      onSession(session);
    });
  };

  const tab = (id: "login" | "register", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === id}
      onClick={() => setMode(id)}
      className="flex-1 border-b-2 py-2 font-semibold"
      style={{
        borderColor: mode === id ? "var(--sf-primary)" : "transparent",
        color: mode === id ? undefined : "var(--sf-muted)",
      }}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto max-w-md px-6 py-12">
      <h1 className="mb-2 text-3xl font-bold">{mode === "forgot" ? "Reset your password" : "Your account"}</h1>
      <p className="mb-6 text-sm" style={muted}>
        {mode === "forgot"
          ? "Enter the email you use for this store and we'll send you a link."
          : `Sign in to ${storeName} to see your orders and check out faster with saved addresses.`}
      </p>
      {mode !== "forgot" ? (
        <div role="tablist" className="mb-6 flex border-b" style={{ borderColor: "var(--sf-border)" }}>
          {tab("login", "Sign in")}
          {tab("register", "Create account")}
        </div>
      ) : null}
      <form key={mode} onSubmit={submit} className="space-y-4">
        {mode === "register" ? (
          <Field label="Full name">
            <input name="name" required autoComplete="name" maxLength={120} className={inputClass} style={fieldStyle} />
          </Field>
        ) : null}
        <Field label="Email">
          <input name="email" type="email" required autoComplete="email" maxLength={254} className={inputClass} style={fieldStyle} />
        </Field>
        {mode === "register" ? (
          <Field label="Phone (optional)">
            <input name="phone" type="tel" autoComplete="tel" maxLength={30} className={inputClass} style={fieldStyle} />
          </Field>
        ) : null}
        {mode !== "forgot" ? (
          <Field label="Password" hint={mode === "register" ? "At least 8 characters." : undefined}>
            <input
              name="password"
              type="password"
              required
              minLength={mode === "register" ? 8 : undefined}
              maxLength={128}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              className={inputClass}
              style={fieldStyle}
            />
          </Field>
        ) : null}
        {action.error ? <Notice tone="error">{action.error}</Notice> : null}
        {action.done ? <Notice tone="ok">{action.done}</Notice> : null}
        <SubmitButton busy={action.busy} busyText="Please wait…">
          {mode === "login" ? "Sign in" : mode === "register" ? "Create account" : "Send reset link"}
        </SubmitButton>
      </form>
      <p className="mt-4 text-center text-sm">
        {mode === "forgot" ? (
          <button type="button" className="underline" onClick={() => setMode("login")}>
            Back to sign in
          </button>
        ) : mode === "login" ? (
          <button type="button" className="underline" onClick={() => setMode("forgot")}>
            Forgot your password?
          </button>
        ) : null}
      </p>
      {onUseCode ? (
        <p className="mt-2 text-center text-sm">
          <button type="button" className="underline" onClick={onUseCode}>
            Email me a sign-in code instead
          </button>
        </p>
      ) : null}
    </div>
  );
}

// ---------- Signed in ----------

const STATUS_LABEL: Record<string, string> = {
  pending: "Placed",
  processing: "Being prepared",
  shipped: "Sent / ready",
  completed: "Completed",
  cancelled: "Cancelled",
};

function paymentLabel(order: ShopperOrderSummary) {
  const refunded = order.refundedTotal ?? 0;
  if (refunded > 0) return refunded >= order.total ? "Refunded" : "Partly refunded";
  if (order.paymentStatus === "paid") return "Paid";
  return order.paymentMethod === "card" ? "Awaiting payment" : "Pay on delivery";
}

function OrdersSection({ storefrontKey, token }: { storefrontKey: string; token: string }) {
  const [orders, setOrders] = useState<ShopperOrderSummary[] | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let active = true;
    shopperApi
      .orders(storefrontKey, token, 1)
      .then(r => {
        if (!active) return;
        setOrders(r.orders);
        setPages(r.meta.pages);
      })
      .catch(e => active && setError(message(e, "Could not load your orders")));
    return () => {
      active = false;
    };
  }, [storefrontKey, token]);

  const more = async () => {
    setLoadingMore(true);
    try {
      const r = await shopperApi.orders(storefrontKey, token, page + 1);
      setOrders(o => [...(o ?? []), ...r.orders]);
      setPage(r.meta.page);
      setPages(r.meta.pages);
    } catch (e) {
      setError(message(e, "Could not load more orders"));
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <section aria-labelledby="orders-heading" className="space-y-4">
      <h2 id="orders-heading" className="text-xl font-semibold">
        Your orders
      </h2>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {!orders && !error ? <p style={muted}>Loading orders…</p> : null}
      {orders && !orders.length ? (
        <p style={muted}>
          No orders yet. Orders placed with your email show here.{" "}
          <a href="/products" className="underline">
            Start shopping
          </a>
        </p>
      ) : null}
      {orders?.length ? (
        <ul className="divide-y border" style={fieldStyle}>
          {orders.map(o => (
            <li key={o.token} style={{ borderColor: "var(--sf-border)" }}>
              <a href={`/orders/${encodeURIComponent(o.token)}`} className="flex items-center gap-4 p-4 hover:opacity-80">
                {o.firstItem?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={o.firstItem.image}
                    alt=""
                    className="h-14 w-14 shrink-0 object-cover"
                    style={{ borderRadius: "var(--sf-radius)" }}
                  />
                ) : (
                  <span
                    className="h-14 w-14 shrink-0"
                    style={{
                      background: "var(--sf-surface)",
                      borderRadius: "var(--sf-radius)",
                    }}
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Order #{o.number}</span>
                  <span className="block truncate text-sm" style={muted}>
                    {o.createdAt
                      ? new Date(o.createdAt).toLocaleDateString(undefined, {
                          dateStyle: "medium",
                        })
                      : ""}{" "}
                    · {o.itemCount} item{o.itemCount === 1 ? "" : "s"}
                    {o.firstItem ? ` · ${o.firstItem.name}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-right text-sm">
                  <span className="block font-semibold">{formatPrice(o.total, o.currency)}</span>
                  <span className="block" style={muted}>
                    {STATUS_LABEL[o.status] ?? o.status} · {paymentLabel(o)}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {orders && page < pages ? (
        <button
          type="button"
          onClick={more}
          disabled={loadingMore}
          className="border px-4 py-2 text-sm font-medium disabled:opacity-50"
          style={fieldStyle}
        >
          {loadingMore ? "Loading…" : "Show more orders"}
        </button>
      ) : null}
    </section>
  );
}

const EMPTY_ADDRESS: SavedAddress = {
  label: "",
  line1: "",
  line2: "",
  city: "",
  postcode: "",
  country: "GB",
};

function AddressForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: SavedAddress;
  onSave: (a: SavedAddress) => Promise<void>;
  onCancel: () => void;
}) {
  const action = useAction();
  const countries = countryOptions();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const get = formValues(e);
    void action.run(() =>
      onSave({
        ...initial,
        label: get("label").trim() || null,
        line1: get("line1").trim(),
        line2: get("line2").trim(),
        city: get("city").trim(),
        postcode: get("postcode").trim(),
        country: get("country"),
      }),
    );
  };
  return (
    <form onSubmit={submit} className="space-y-3 border p-4" style={fieldStyle}>
      <Field label="Label (optional)" hint="For example Home or Work.">
        <input name="label" defaultValue={initial.label ?? ""} maxLength={40} className={inputClass} style={fieldStyle} />
      </Field>
      <Field label="Address line 1">
        <input
          name="line1"
          required
          defaultValue={initial.line1}
          autoComplete="address-line1"
          maxLength={200}
          className={inputClass}
          style={fieldStyle}
        />
      </Field>
      <Field label="Address line 2 (optional)">
        <input
          name="line2"
          defaultValue={initial.line2 ?? ""}
          autoComplete="address-line2"
          maxLength={200}
          className={inputClass}
          style={fieldStyle}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Town / city">
          <input
            name="city"
            required
            defaultValue={initial.city}
            autoComplete="address-level2"
            maxLength={100}
            className={inputClass}
            style={fieldStyle}
          />
        </Field>
        <Field label="Postcode">
          <input
            name="postcode"
            defaultValue={initial.postcode ?? ""}
            autoComplete="postal-code"
            maxLength={20}
            className={inputClass}
            style={fieldStyle}
          />
        </Field>
      </div>
      <Field label="Country / region">
        <select name="country" defaultValue={initial.country} className={inputClass} style={{ ...fieldStyle, colorScheme: "light" }}>
          {countries.map(c => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      {action.error ? <Notice tone="error">{action.error}</Notice> : null}
      <div className="flex gap-2">
        <button type="submit" disabled={action.busy} className="px-4 py-2 font-semibold disabled:opacity-50" style={primaryButton}>
          {action.busy ? "Saving…" : "Save address"}
        </button>
        <button type="button" onClick={onCancel} className="border px-4 py-2" style={fieldStyle}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function AddressesSection({ account, save }: { account: ShopperAccount; save: (addresses: SavedAddress[]) => Promise<void> }) {
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const action = useAction();
  const list = account.addresses;

  const store = async (next: SavedAddress[]) => {
    await save(next);
    setEditing(null);
  };

  return (
    <section aria-labelledby="addresses-heading" className="space-y-4">
      <h2 id="addresses-heading" className="text-xl font-semibold">
        Addresses
      </h2>
      {action.error ? <Notice tone="error">{action.error}</Notice> : null}
      {!list.length && editing === null ? <p style={muted}>No saved addresses yet. You can also save one at checkout.</p> : null}
      <ul className="grid gap-3 sm:grid-cols-2">
        {list.map((a, i) =>
          editing === i ? (
            <li key={a.id ?? i} className="sm:col-span-2">
              <AddressForm initial={a} onCancel={() => setEditing(null)} onSave={next => store(list.map((x, j) => (j === i ? next : x)))} />
            </li>
          ) : (
            <li key={a.id ?? i} className="border p-4 text-sm" style={fieldStyle}>
              <p className="mb-1 font-semibold">
                {a.label || "Address"}
                {a.isDefault ? (
                  <span className="ml-2 rounded px-1.5 py-0.5 text-xs font-medium" style={{ background: "var(--sf-surface)" }}>
                    Default
                  </span>
                ) : null}
              </p>
              <p>{a.line1}</p>
              {a.line2 ? <p>{a.line2}</p> : null}
              <p>
                {a.city}
                {a.postcode ? ` ${a.postcode}` : ""}
              </p>
              <p>{countryName(a.country)}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" className="underline" onClick={() => setEditing(i)}>
                  Edit
                </button>
                {!a.isDefault ? (
                  <button
                    type="button"
                    className="underline"
                    disabled={action.busy}
                    onClick={() => void action.run(() => save(list.map((x, j) => ({ ...x, isDefault: j === i }))))}
                  >
                    Make default
                  </button>
                ) : null}
                <button
                  type="button"
                  className="underline"
                  disabled={action.busy}
                  onClick={() => void action.run(() => save(list.filter((_, j) => j !== i)))}
                >
                  Remove
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
      {editing === "new" ? (
        <AddressForm
          initial={{ ...EMPTY_ADDRESS, isDefault: !list.length }}
          onCancel={() => setEditing(null)}
          onSave={a => store([...list, a])}
        />
      ) : list.length < 10 && editing === null ? (
        <button type="button" onClick={() => setEditing("new")} className="border px-4 py-2 text-sm font-medium" style={fieldStyle}>
          Add an address
        </button>
      ) : null}
    </section>
  );
}

function DetailsSection({
  storefrontKey,
  token,
  account,
  method,
  onAccount,
  onSession,
}: {
  storefrontKey: string;
  token: string;
  account: ShopperAccount;
  method: SignInMethod;
  onAccount: (a: ShopperAccount) => void;
  onSession: (s: Session) => void;
}) {
  const profile = useAction();
  const password = useAction();
  const noPassword = account.hasPassword === false;

  const saveProfile = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const get = formValues(e);
    void profile.run(async () => {
      onAccount(
        await shopperApi.update(storefrontKey, token, {
          name: get("name").trim(),
          phone: get("phone").trim(),
        }),
      );
      return "Saved.";
    });
  };

  const changePassword = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const get = formValues(e);
    void password.run(async () => {
      onSession(
        await shopperApi.changePassword(storefrontKey, token, {
          ...(noPassword ? {} : { currentPassword: get("current") }),
          newPassword: get("next"),
        }),
      );
      form.reset();
      return noPassword
        ? "Password set. You can now sign in with it or with a code."
        : "Password changed. You've been signed out on your other devices.";
    });
  };

  return (
    <section aria-labelledby="details-heading" className="grid gap-8 md:grid-cols-2">
      <form onSubmit={saveProfile} className="space-y-3">
        <h2 id="details-heading" className="text-xl font-semibold">
          Your details
        </h2>
        <Field label="Full name">
          <input
            name="name"
            required
            defaultValue={account.name}
            autoComplete="name"
            maxLength={120}
            className={inputClass}
            style={fieldStyle}
          />
        </Field>
        <Field label="Email" hint="Contact the store to change the email on your account.">
          <input value={account.email} readOnly className={`${inputClass} opacity-70`} style={fieldStyle} />
        </Field>
        <Field label="Phone (optional)">
          <input
            name="phone"
            type="tel"
            defaultValue={account.phone ?? ""}
            autoComplete="tel"
            maxLength={30}
            className={inputClass}
            style={fieldStyle}
          />
        </Field>
        {profile.error ? <Notice tone="error">{profile.error}</Notice> : null}
        {profile.done ? <Notice tone="ok">{profile.done}</Notice> : null}
        <button type="submit" disabled={profile.busy} className="px-4 py-2 font-semibold disabled:opacity-50" style={primaryButton}>
          {profile.busy ? "Saving…" : "Save details"}
        </button>
      </form>
      {method === "code" ? null : (
        <form onSubmit={changePassword} className="space-y-3">
          <h2 className="text-xl font-semibold">Password</h2>
          {noPassword ? (
            <p className="text-sm" style={muted}>
              You sign in with emailed codes. Add a password if you&apos;d like to use one too.
            </p>
          ) : (
            <Field label="Current password">
              <input
                name="current"
                type="password"
                required
                autoComplete="current-password"
                maxLength={128}
                className={inputClass}
                style={fieldStyle}
              />
            </Field>
          )}
          <Field label={noPassword ? "Password" : "New password"} hint="At least 8 characters.">
            <input
              name="next"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              className={inputClass}
              style={fieldStyle}
            />
          </Field>
          {password.error ? <Notice tone="error">{password.error}</Notice> : null}
          {password.done ? <Notice tone="ok">{password.done}</Notice> : null}
          <button type="submit" disabled={password.busy} className="px-4 py-2 font-semibold disabled:opacity-50" style={primaryButton}>
            {password.busy ? "Saving…" : noPassword ? "Set password" : "Change password"}
          </button>
        </form>
      )}
    </section>
  );
}

function SessionSection({
  storefrontKey,
  token,
  signOut,
  account,
}: {
  storefrontKey: string;
  token: string;
  signOut: () => void;
  account: ShopperAccount;
}) {
  // Code accounts have no password: typing the email confirms.
  const byEmail = account.hasPassword === false;
  const everywhere = useAction();
  const removal = useAction();

  const deleteAccount = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const get = formValues(e);
    void removal.run(async () => {
      await shopperApi.deleteAccount(storefrontKey, token, byEmail ? { email: get("email").trim() } : { password: get("password") });
      signOut();
    });
  };

  return (
    <section className="space-y-4 border-t pt-8" style={{ borderColor: "var(--sf-border)" }}>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={signOut} className="border px-4 py-2 font-medium" style={fieldStyle}>
          Sign out
        </button>
        <button
          type="button"
          disabled={everywhere.busy}
          onClick={() =>
            void everywhere.run(async () => {
              await shopperApi.signOutEverywhere(storefrontKey, token);
              signOut();
            })
          }
          className="border px-4 py-2 font-medium disabled:opacity-50"
          style={fieldStyle}
        >
          Sign out on all devices
        </button>
      </div>
      {everywhere.error ? <Notice tone="error">{everywhere.error}</Notice> : null}
      <details>
        <summary className="cursor-pointer text-sm underline" style={muted}>
          Delete my account
        </summary>
        <form onSubmit={deleteAccount} className="mt-3 max-w-sm space-y-3">
          <p className="text-sm" style={muted}>
            This deletes your sign-in, saved addresses and order history list. The store keeps the orders you placed, as it needs them for
            its records.
          </p>
          {byEmail ? (
            <Field label="Type your email to confirm">
              <input name="email" type="email" required autoComplete="off" maxLength={254} className={inputClass} style={fieldStyle} />
            </Field>
          ) : (
            <Field label="Your password">
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                maxLength={128}
                className={inputClass}
                style={fieldStyle}
              />
            </Field>
          )}
          {removal.error ? <Notice tone="error">{removal.error}</Notice> : null}
          <button
            type="submit"
            disabled={removal.busy}
            className="bg-red-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
            style={{ borderRadius: "var(--sf-radius)" }}
          >
            {removal.busy ? "Deleting…" : "Delete account"}
          </button>
        </form>
      </details>
    </section>
  );
}

/** /account: sign in / create an account, or the shopper's orders, addresses and details. */
export function AccountPage({
  storefrontKey,
  storeName,
  next,
  signInMethod = "password",
  linkToken,
}: {
  storefrontKey: string;
  storeName: string;
  next?: string;
  /** From the store (older APIs omit it: passwords). */
  signInMethod?: SignInMethod;
  /** ?signin=… from the code email's one-click link. */
  linkToken?: string;
}) {
  const { state, signIn, signOut, setAccount } = useShopper(storefrontKey);
  const onSession = useCallback(
    (session: Session) => {
      signIn(session);
      if (next) window.location.assign(safeNext(next));
    },
    [signIn, next],
  );

  if (state.status === "loading") {
    return (
      <p className="mx-auto max-w-5xl px-6 py-12" style={muted}>
        Loading your account…
      </p>
    );
  }
  if (state.status === "signed-out") {
    return (
      <SignInPanel
        storefrontKey={storefrontKey}
        storeName={storeName}
        method={signInMethod}
        linkToken={linkToken}
        onSession={onSession}
      />
    );
  }

  const { token, account } = state;
  return (
    <div className="mx-auto max-w-4xl space-y-12 px-6 py-12">
      <div>
        <h1 className="text-3xl font-bold">Hello, {account.name.split(" ")[0]}</h1>
        <p className="mt-1 text-sm" style={muted}>
          Signed in as {account.email}
        </p>
      </div>
      <OrdersSection storefrontKey={storefrontKey} token={token} />
      <AddressesSection
        account={account}
        save={async addresses => setAccount(await shopperApi.saveAddresses(storefrontKey, token, addresses))}
      />
      <DetailsSection
        storefrontKey={storefrontKey}
        token={token}
        account={account}
        method={signInMethod}
        onAccount={setAccount}
        onSession={signIn}
      />
      <SessionSection storefrontKey={storefrontKey} token={token} signOut={signOut} account={account} />
    </div>
  );
}

/** /account/reset?token=… from the reset email. */
export function ResetPasswordPage({ storefrontKey, token }: { storefrontKey: string; token: string | undefined }) {
  const { signIn } = useShopper(storefrontKey);
  const action = useAction();

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const get = formValues(e);
    if (get("password") !== get("confirm")) return void action.run(async () => Promise.reject(new Error("The passwords don't match")));
    void action.run(async () => {
      signIn(await shopperApi.confirmReset(storefrontKey, token ?? "", get("password")));
      window.location.assign("/account");
    });
  };

  if (!token) {
    return (
      <div className="mx-auto max-w-md px-6 py-12">
        <h1 className="mb-3 text-2xl font-bold">This link is incomplete</h1>
        <p style={muted}>
          Open the link from your email again, or{" "}
          <a href="/account" className="underline">
            ask for a new one
          </a>
          .
        </p>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-md px-6 py-12">
      <h1 className="mb-6 text-3xl font-bold">Choose a new password</h1>
      <form onSubmit={submit} className="space-y-4">
        <Field label="New password" hint="At least 8 characters.">
          <input
            name="password"
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            className={inputClass}
            style={fieldStyle}
          />
        </Field>
        <Field label="Type it again">
          <input
            name="confirm"
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            className={inputClass}
            style={fieldStyle}
          />
        </Field>
        {action.error ? (
          <Notice tone="error">
            {action.error}{" "}
            {/expired|invalid/i.test(action.error) ? (
              <a href="/account" className="underline">
                Ask for a new link
              </a>
            ) : null}
          </Notice>
        ) : null}
        <SubmitButton busy={action.busy} busyText="Saving…">
          Save password and sign in
        </SubmitButton>
      </form>
    </div>
  );
}
