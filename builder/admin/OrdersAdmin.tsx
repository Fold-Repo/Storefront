"use client";

import { useCallback, useEffect, useState } from "react";
import { formatPrice } from "../catalogApi";
import { countryName } from "../commerce/countries";
import { apiErrorMessage, merchantApi } from "../merchantApi";
import type { MerchantOrder, OrderStatus, StorefrontSummary } from "../types";
import { button, card, primaryButton } from "./AdminShell";

const STATUS_LABEL: Record<string, string> = {
  pending: "New",
  processing: "Processing",
  shipped: "Sent / ready",
  completed: "Completed",
  cancelled: "Cancelled",
};

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  processing: "bg-blue-100 text-blue-800",
  shipped: "bg-indigo-100 text-indigo-800",
  completed: "bg-green-100 text-green-800",
  cancelled: "bg-gray-200 text-gray-700",
};

/** Same transitions as the backend (CommerceService STATUS_FLOW). */
const NEXT_STATUS: Record<string, OrderStatus[]> = {
  pending: ["processing", "shipped", "completed", "cancelled"],
  processing: ["shipped", "completed", "cancelled"],
  shipped: ["completed"],
  completed: [],
  cancelled: [],
};

function actionLabel(status: OrderStatus, order: MerchantOrder) {
  if (status === "shipped") return order.deliveryMethod?.requiresAddress ? "Mark sent" : "Mark ready to collect";
  if (status === "processing") return "Start processing";
  if (status === "completed") return "Mark completed";
  return "Cancel order";
}

function paymentText(order: MerchantOrder) {
  if (order.paymentStatus === "paid") return order.paymentMethod === "card" ? "Paid by card" : "Paid";
  return order.paymentMethod === "card" ? "Awaiting card payment" : "Pay on delivery";
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[status] ?? "bg-gray-100"}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function OrdersAdmin({ storefront }: { storefront: StorefrontSummary }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Awaited<ReturnType<typeof merchantApi.listOrders>> | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    merchantApi
      .listOrders(storefront.id, page)
      .then(setData)
      .catch(e => setError(apiErrorMessage(e, "Could not load orders")));
  }, [storefront.id, page]);

  useEffect(load, [load]);

  const replace = (order: MerchantOrder) =>
    setData(d => (d ? { ...d, orders: d.orders.map(o => (o.id === order.id ? order : o)) } : d));

  const run = async (key: string, fn: () => Promise<MerchantOrder>) => {
    setBusy(key);
    setError(null);
    try {
      replace(await fn());
    } catch (e) {
      setError(apiErrorMessage(e, "That didn't work"));
    } finally {
      setBusy(null);
    }
  };

  const money = (n: number) => formatPrice(n, storefront.currency);
  const selected = data?.orders.find(o => o.id === selectedId) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Orders</h1>
        <button type="button" className={button} onClick={load}>
          Refresh
        </button>
      </div>
      {error ? (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
        <section className={`${card} overflow-x-auto p-0`}>
          {data === null ? (
            <p className="p-5 text-sm text-gray-500">Loading…</p>
          ) : data.orders.length === 0 ? (
            <p className="p-5 text-sm text-gray-500">No online orders yet. They appear here as soon as a shopper checks out.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Order</th>
                  <th className="px-4 py-2 font-medium">Date</th>
                  <th className="px-4 py-2 font-medium">Customer</th>
                  <th className="px-4 py-2 font-medium">Payment</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                {data.orders.map(o => (
                  <tr
                    key={o.id}
                    className={`cursor-pointer border-b last:border-0 hover:bg-gray-50 ${o.id === selectedId ? "bg-blue-50" : ""}`}
                    onClick={() => setSelectedId(o.id)}
                  >
                    <td className="px-4 py-3 font-medium">
                      <button type="button" className="underline-offset-2 hover:underline" onClick={() => setSelectedId(o.id)}>
                        #{o.number}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ""}</td>
                    <td className="px-4 py-3">{o.customer.name}</td>
                    <td className="px-4 py-3 text-gray-600">{paymentText(o)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3 text-right">{money(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {data && data.meta.pages > 1 ? (
            <div className="flex items-center justify-between border-t px-4 py-2 text-sm">
              <button type="button" className={button} disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                Previous
              </button>
              <span className="text-gray-500">
                Page {data.meta.page} of {data.meta.pages}
              </span>
              <button type="button" className={button} disabled={page >= data.meta.pages} onClick={() => setPage(p => p + 1)}>
                Next
              </button>
            </div>
          ) : null}
        </section>

        <aside className={`${card} lg:sticky lg:top-6`} aria-live="polite">
          {!selected ? (
            <p className="text-sm text-gray-500">Select an order to see its details.</p>
          ) : (
            <OrderDetail order={selected} money={money} busy={busy} run={run} storefrontId={storefront.id} />
          )}
        </aside>
      </div>
    </div>
  );
}

function OrderDetail({
  order,
  money,
  busy,
  run,
  storefrontId,
}: {
  order: MerchantOrder;
  money: (n: number) => string;
  busy: string | null;
  run: (key: string, fn: () => Promise<MerchantOrder>) => Promise<void>;
  storefrontId: number;
}) {
  const a = order.shippingAddress;
  const paid = order.paymentStatus === "paid";
  const canMarkPaid = !paid && order.paymentMethod === "manual" && order.status !== "cancelled";
  const saleFailed = paid && order.saleState === "failed";
  const next = (NEXT_STATUS[order.status] ?? []).filter(s => !(s === "cancelled" && paid));

  return (
    <div className="space-y-5 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Order #{order.number}</h2>
          <p className="text-gray-500">{order.createdAt ? new Date(order.createdAt).toLocaleString() : ""}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <div>
        <h3 className="mb-1 font-medium">Payment</h3>
        <p className="text-gray-700">{paymentText(order)}</p>
        {order.saleId ? <p className="text-gray-500">Recorded as POS sale #{order.saleId}</p> : null}
        {saleFailed ? <p className="text-red-700">Paid, but the POS sale couldn&apos;t be created.</p> : null}
        {canMarkPaid || saleFailed ? (
          <button
            type="button"
            className={`${primaryButton} mt-2`}
            disabled={busy !== null}
            onClick={() => run("paid", () => merchantApi.markOrderPaid(storefrontId, order.id))}
          >
            {busy === "paid" ? "Saving…" : saleFailed ? "Retry POS sale" : "Mark as paid"}
          </button>
        ) : null}
        {canMarkPaid ? <p className="mt-1 text-xs text-gray-500">Records a cash sale in your POS and reduces stock.</p> : null}
      </div>

      {next.length ? (
        <div>
          <h3 className="mb-2 font-medium">Update status</h3>
          <div className="flex flex-wrap gap-2">
            {next.map(s => (
              <button
                key={s}
                type="button"
                className={s === "cancelled" ? `${button} text-red-700` : button}
                disabled={busy !== null}
                onClick={() => {
                  if (s === "cancelled" && !window.confirm(`Cancel order #${order.number}? The customer is emailed.`)) return;
                  void run(s, () => merchantApi.setOrderStatus(storefrontId, order.id, s));
                }}
              >
                {busy === s ? "Saving…" : actionLabel(s, order)}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-gray-500">The customer is emailed when an order is sent, ready or cancelled.</p>
        </div>
      ) : null}

      <div>
        <h3 className="mb-1 font-medium">Customer</h3>
        <p>{order.customer.name}</p>
        <p>
          <a className="text-blue-700 underline" href={`mailto:${order.customer.email}`}>
            {order.customer.email}
          </a>
        </p>
        {order.customer.phone ? <p>{order.customer.phone}</p> : null}
      </div>

      <div>
        <h3 className="mb-1 font-medium">{order.deliveryMethod?.label ?? "Delivery"}</h3>
        {a ? (
          <p className="whitespace-pre-line text-gray-700">
            {[a.line1, a.line2, [a.city, a.postcode].filter(Boolean).join(" "), countryName(a.country)].filter(Boolean).join("\n")}
          </p>
        ) : (
          <p className="text-gray-700">Collection</p>
        )}
      </div>

      {order.note ? (
        <div>
          <h3 className="mb-1 font-medium">Note</h3>
          <p className="whitespace-pre-line text-gray-700">{order.note}</p>
        </div>
      ) : null}

      <div>
        <h3 className="mb-1 font-medium">Items</h3>
        <ul className="divide-y">
          {order.lines.map((l, i) => (
            <li key={i} className="flex justify-between gap-3 py-1.5">
              <span>
                {l.name}
                {l.variantName ? <span className="text-gray-500"> · {l.variantName}</span> : null} × {l.quantity}
              </span>
              <span>{l.lineTotal !== null ? money(l.lineTotal) : ""}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1 border-t pt-2">
          <Row label="Subtotal" value={money(order.subtotal)} />
          {order.discount ? <Row label={`Discount${order.discountCode ? ` (${order.discountCode})` : ""}`} value={`−${money(order.discount)}`} /> : null}
          <Row label="Delivery" value={order.shipping ? money(order.shipping) : "Free"} />
          {order.tax && !order.taxIncluded ? <Row label={order.taxLabel ?? "Tax"} value={money(order.tax)} /> : null}
          <Row label="Total" value={money(order.total)} strong />
          {order.tax && order.taxIncluded ? <Row label={`Includes ${order.taxLabel ?? "tax"}`} value={money(order.tax)} muted /> : null}
        </dl>
      </div>
    </div>
  );
}

function Row({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "font-semibold" : ""} ${muted ? "text-gray-500" : ""}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
