"use client";

/**
 * Browser client for shopper accounts.
 * Backend: /api/v1/public/storefront/:key/account/*
 *
 * The session token is kept in localStorage per store (like the cart token) and
 * sent as a Bearer header. It only works on the store it was issued for, and
 * "sign out everywhere" or a password change ends it on the server.
 */

import { useCallback, useEffect, useState } from "react";
import { publicUrl } from "../catalogApi";
import type { SavedAddress, ShopperAccount, ShopperOrderPage } from "../types";
import { CartApiError } from "./cartApi";

const storageKey = (key: string) => `sf-shopper:${key.toLowerCase()}`;
const CHANGE_EVENT = "sf-shopper-change";

export function readShopperToken(key: string): string | null {
  try {
    return window.localStorage.getItem(storageKey(key));
  } catch {
    return null;
  }
}

export function writeShopperToken(key: string, token: string | null) {
  try {
    if (token) window.localStorage.setItem(storageKey(key), token);
    else window.localStorage.removeItem(storageKey(key));
  } catch {
    // Private mode: the session lasts for this page view only.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

async function send<T>(method: string, url: string, { body, token }: { body?: unknown; token?: string | null } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, {
    method,
    cache: "no-store",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as {
    data?: T;
    error?: string;
    code?: string;
  } | null;
  if (!res.ok || !json?.data) {
    throw new CartApiError(json?.error || "Something went wrong. Please try again.", res.status, json?.code);
  }
  return json.data;
}

interface Session {
  token: string;
  customer: ShopperAccount;
}

export const shopperApi = {
  register: (key: string, input: { name: string; email: string; password: string; phone?: string }) =>
    send<Session>("POST", publicUrl(key, "/account/register"), { body: input }),
  login: (key: string, input: { email: string; password: string }) =>
    send<Session>("POST", publicUrl(key, "/account/login"), { body: input }),
  me: (key: string, token: string) => send<ShopperAccount>("GET", publicUrl(key, "/account"), { token }),
  update: (key: string, token: string, input: { name?: string; phone?: string }) =>
    send<ShopperAccount>("PATCH", publicUrl(key, "/account"), {
      token,
      body: input,
    }),
  changePassword: (key: string, token: string, input: { currentPassword?: string; newPassword: string }) =>
    send<Session>("POST", publicUrl(key, "/account/password"), {
      token,
      body: input,
    }),
  signOutEverywhere: (key: string, token: string) =>
    send<{ signedOut: true }>("POST", publicUrl(key, "/account/sign-out-everywhere"), { token }),
  saveAddresses: (key: string, token: string, addresses: SavedAddress[]) =>
    send<ShopperAccount>("PUT", publicUrl(key, "/account/addresses"), {
      token,
      body: { addresses },
    }),
  orders: (key: string, token: string, page = 1) =>
    send<ShopperOrderPage>("GET", publicUrl(key, "/account/orders", { page, limit: 10 }), { token }),
  requestReset: (key: string, email: string) =>
    send<{ sent: true }>("POST", publicUrl(key, "/account/password-reset"), {
      body: { email, returnOrigin: window.location.origin },
    }),
  confirmReset: (key: string, token: string, password: string) =>
    send<Session>("POST", publicUrl(key, "/account/password-reset/confirm"), {
      body: { token, password },
    }),
  /** Emails a one-time sign-in code and link (same answer whether or not the email has an account). */
  requestCode: (key: string, email: string) =>
    send<{ sent: true; resendAfterSeconds: number }>("POST", publicUrl(key, "/account/code"), {
      body: { email, returnOrigin: window.location.origin },
    }),
  /** Signs in with the emailed code, or with the token from the email's link. */
  verifyCode: (key: string, input: { email: string; code: string } | { token: string }) =>
    send<Session>("POST", publicUrl(key, "/account/code/verify"), { body: input }),
  /** Password accounts confirm with the password; code accounts by typing their email. */
  deleteAccount: (key: string, token: string, confirm: { password: string } | { email: string }) =>
    send<{ deleted: true }>("DELETE", publicUrl(key, "/account"), {
      token,
      body: confirm,
    }),
};

export type ShopperState =
  { status: "loading" } | { status: "signed-out" } | { status: "signed-in"; token: string; account: ShopperAccount };

/** Reads the saved session and checks it with the server. */
async function sessionState(storefrontKey: string | null | undefined): Promise<ShopperState> {
  const token = storefrontKey ? readShopperToken(storefrontKey) : null;
  if (!storefrontKey || !token) return { status: "signed-out" };
  try {
    return { status: "signed-in", token, account: await shopperApi.me(storefrontKey, token) };
  } catch (e) {
    if (e instanceof CartApiError && (e.status === 401 || e.status === 503)) writeShopperToken(storefrontKey, null);
    return { status: "signed-out" };
  }
}

/**
 * The shopper's session on this store. A token the server no longer accepts is
 * dropped (status "signed-out"); a network error keeps it for the next try.
 */
export function useShopper(storefrontKey: string | null | undefined) {
  const [state, setState] = useState<ShopperState>({ status: "loading" });

  const load = useCallback(() => {
    void sessionState(storefrontKey).then(setState);
  }, [storefrontKey]);

  useEffect(() => {
    let active = true;
    void sessionState(storefrontKey).then(next => active && setState(next));
    const onStorage = (e: StorageEvent) => {
      if (storefrontKey && e.key === storageKey(storefrontKey)) load();
    };
    window.addEventListener(CHANGE_EVENT, load);
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener(CHANGE_EVENT, load);
      window.removeEventListener("storage", onStorage);
    };
  }, [load, storefrontKey]);

  /** Stores a new session (after sign-in, sign-up, password change or reset). */
  const signIn = useCallback(
    (session: Session) => {
      if (!storefrontKey) return;
      writeShopperToken(storefrontKey, session.token);
      setState({
        status: "signed-in",
        token: session.token,
        account: session.customer,
      });
    },
    [storefrontKey],
  );

  const signOut = useCallback(() => {
    if (storefrontKey) writeShopperToken(storefrontKey, null);
    setState({ status: "signed-out" });
  }, [storefrontKey]);

  const setAccount = useCallback((account: ShopperAccount) => {
    setState(s => (s.status === "signed-in" ? { ...s, account } : s));
  }, []);

  return { state, signIn, signOut, setAccount, reload: load };
}

/** Only same-site paths, so ?next= can't send the shopper elsewhere. */
export function safeNext(value: string | null | undefined, fallback = "/account") {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : fallback;
}
