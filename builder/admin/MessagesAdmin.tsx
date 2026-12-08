"use client";

import { useCallback, useEffect, useState } from "react";
import { apiErrorMessage, merchantApi } from "../merchantApi";
import type { ContactMessage, ContactMessagePage, StorefrontSummary } from "../types";
import { button, card } from "./AdminShell";

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Inbox for messages shoppers send through the store's Contact form sections. */
export function MessagesAdmin({ storefront }: { storefront: StorefrontSummary }) {
  const [data, setData] = useState<ContactMessagePage | null>(null);
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(
    () =>
      merchantApi
        .listMessages(storefront.id, { page, unread: unreadOnly })
        .then(d => {
          setData(d);
          setError(null);
        })
        .catch(e => setError(apiErrorMessage(e, "Could not load messages"))),
    [storefront.id, page, unreadOnly],
  );

  useEffect(() => {
    load();
  }, [load]);

  const act = async (message: ContactMessage, fn: () => Promise<unknown>, failure: string) => {
    setBusyId(message.id);
    try {
      await fn();
      await load();
    } catch (e) {
      setError(apiErrorMessage(e, failure));
    } finally {
      setBusyId(null);
    }
  };

  const toggleRead = (m: ContactMessage) => act(m, () => merchantApi.setMessageRead(storefront.id, m.id, !m.read), "Could not update the message");
  const remove = (m: ContactMessage) => {
    if (!window.confirm(`Delete the message from ${m.name}? This can't be undone.`)) return;
    act(m, () => merchantApi.deleteMessage(storefront.id, m.id), "Could not delete the message");
  };
  // Replying from the inbox marks the message read.
  const replied = (m: ContactMessage) => {
    if (!m.read) merchantApi.setMessageRead(storefront.id, m.id, true).then(load).catch(() => {});
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Messages</h1>
          <p className="text-sm text-gray-500">
            What shoppers send through the Contact form on your store. You also get each one by email.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={e => {
              setPage(1);
              setUnreadOnly(e.target.checked);
            }}
          />
          Unread only{data ? ` (${data.unread})` : ""}
        </label>
      </div>

      {error ? <p className="rounded bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p> : null}

      {!data ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : data.messages.length === 0 ? (
        <div className={`${card} text-sm text-gray-600`}>
          {unreadOnly ? (
            <p>No unread messages.</p>
          ) : (
            <>
              <p className="font-medium text-gray-900">No messages yet</p>
              <p className="mt-1">
                Add a <strong>Contact form</strong> section to a page (for example your Contact page) in the Pages editor, then publish it.
              </p>
            </>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {data.messages.map(m => (
            <li key={m.id} className={`${card} ${m.read ? "" : "border-blue-300"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">
                    {!m.read ? <span className="mr-2 inline-block h-2 w-2 rounded-full bg-blue-600 align-middle" aria-label="Unread" /> : null}
                    {m.name}
                  </p>
                  <p className="text-sm text-gray-500">
                    {m.email}
                    {m.phone ? ` · ${m.phone}` : ""}
                    {` · ${when(m.createdAt)}`}
                    {m.pagePath ? ` · from ${m.pagePath}` : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <a
                    className={button}
                    href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: your message to ${storefront.name ?? storefront.handle}`)}`}
                    onClick={() => replied(m)}
                  >
                    Reply
                  </a>
                  <button type="button" className={button} disabled={busyId === m.id} onClick={() => toggleRead(m)}>
                    Mark {m.read ? "unread" : "read"}
                  </button>
                  <button type="button" className={`${button} text-red-700`} disabled={busyId === m.id} onClick={() => remove(m)}>
                    Delete
                  </button>
                </div>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm text-gray-800">{m.message}</p>
            </li>
          ))}
        </ul>
      )}

      {data && pages > 1 ? (
        <div className="flex items-center gap-3 text-sm">
          <button type="button" className={button} disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
            Previous
          </button>
          <span className="text-gray-500">
            Page {page} of {pages}
          </span>
          <button type="button" className={button} disabled={page >= pages} onClick={() => setPage(p => p + 1)}>
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
