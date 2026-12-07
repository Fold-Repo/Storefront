"use client";

import { useCallback, useEffect, useState } from "react";
import { formatPrice } from "../catalogApi";
import { countryName } from "../commerce/countries";
import { apiErrorMessage, merchantApi } from "../merchantApi";
import type { MerchantOrder, OrderRefund, OrderStatus, StorefrontSummary } from "../types";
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
  const refunded = order.refundedTotal ?? 0;
  if (refunded > 0) return refunded >= order.total ? "Refunded" : "Partly refunded";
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
            <OrderDetail order={selected} money={money} busy={busy} run={run} storefrontId={storefront.id} onOrder={replace} />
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
  onOrder,
}: {
  order: MerchantOrder;
  money: (n: number) => string;
  busy: string | null;
  run: (key: string, fn: () => Promise<MerchantOrder>) => Promise<void>;
  storefrontId: number;
  onOrder: (order: MerchantOrder) => void;
}) {
  const a = order.shippingAddress;
  const paid = order.paymentStatus === "paid";
  const fullyRefunded = (order.refundedTotal ?? 0) >= order.total;
  const canMarkPaid = !paid && order.paymentMethod === "manual" && order.status !== "cancelled";
  const saleFailed = paid && order.saleState === "failed";
  const next = (NEXT_STATUS[order.status] ?? []).filter(s => !(s === "cancelled" && paid && !fullyRefunded));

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

      {paid ? <RefundsPanel key={order.id} order={order} money={money} storefrontId={storefrontId} onOrder={onOrder} /> : null}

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
          {order.refundedTotal ? <Row label="Refunded" value={`−${money(order.refundedTotal)}`} /> : null}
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

const REFUND_STATUS: Record<OrderRefund["status"], string> = {
  succeeded: "Refunded",
  pending: "Pending at Stripe",
  failed: "Failed",
};

const lineKey = (l: { productId: number; variantId: number | null }) => `${l.productId}:${l.variantId ?? 0}`;

/** Refund history of a paid order and a form to refund money, optionally returning items to stock. */
function RefundsPanel({
  order,
  money,
  storefrontId,
  onOrder,
}: {
  order: MerchantOrder;
  money: (n: number) => string;
  storefrontId: number;
  onOrder: (order: MerchantOrder) => void;
}) {
  const [refunds, setRefunds] = useState<OrderRefund[] | null>(null);
  const [open, setOpen] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [amount, setAmount] = useState("");
  const [amountTouched, setAmountTouched] = useState(false);
  const [restock, setRestock] = useState(true);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    merchantApi
      .listRefunds(storefrontId, order.id)
      .then(r => active && setRefunds(r))
      .catch(() => active && setRefunds([]));
    return () => {
      active = false;
    };
  }, [storefrontId, order.id]);

  const remaining = Math.max(0, Math.round((order.total - (order.refundedTotal ?? 0)) * 100) / 100);
  const returned = new Map<string, number>();
  (refunds ?? [])
    .filter(r => r.status !== "failed")
    .forEach(r => r.lines.forEach(l => returned.set(lineKey(l), (returned.get(lineKey(l)) ?? 0) + l.quantity)));
  const lines = order.lines.map(l => {
    const key = lineKey({ productId: l.productId, variantId: l.variantId ?? null });
    return { ...l, unitPrice: l.unitPrice ?? 0, key, left: l.quantity - (returned.get(key) ?? 0) };
  });
  const itemsValue = Math.round(lines.reduce((t, l) => t + (quantities[l.key] ?? 0) * l.unitPrice, 0) * 100) / 100;
  // The amount follows the chosen items until the merchant types their own.
  const effectiveAmount = amountTouched ? amount : itemsValue ? String(Math.min(itemsValue, remaining)) : "";
  const hasItems = lines.some(l => (quantities[l.key] ?? 0) > 0);
  const card = order.paymentMethod === "card";

  const submit = async () => {
    const value = Number(effectiveAmount);
    if (!(value > 0)) return setError("Enter an amount to refund");
    const how = card ? "to the customer's card through Stripe" : "as cash you give back to the customer";
    if (!window.confirm(`Refund ${money(value)} ${how}? This can't be undone.`)) return;
    setBusy(true);
    setError(null);
    try {
      const result = await merchantApi.refundOrder(storefrontId, order.id, {
        amount: value,
        reason: reason.trim() || undefined,
        items: lines.filter(l => (quantities[l.key] ?? 0) > 0).map(l => ({ productId: l.productId, variantId: l.variantId ?? null, quantity: quantities[l.key] })),
        restock: hasItems && restock,
      });
      setRefunds(r => [...(r ?? []), result.refund]);
      onOrder(result.order);
      setOpen(false);
      setQuantities({});
      setAmount("");
      setAmountTouched(false);
      setReason("");
    } catch (e) {
      setError(apiErrorMessage(e, "The refund didn't go through"));
      merchantApi.listRefunds(storefrontId, order.id).then(setRefunds).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h3 className="mb-1 font-medium">Refunds</h3>
      {refunds?.length ? (
        <ul className="mb-2 space-y-2">
          {refunds.map(r => (
            <li key={r.id} className="rounded border p-2">
              <div className="flex justify-between gap-2">
                <span className="font-medium">{money(r.amount)}</span>
                <span className={r.status === "failed" ? "text-red-700" : "text-gray-600"}>
                  {REFUND_STATUS[r.status]} · {r.provider === "stripe" ? "card" : "cash"}
                </span>
              </div>
              <p className="text-xs text-gray-500">
                {r.createdAt ? new Date(r.createdAt).toLocaleString() : ""}
                {r.lines.length ? ` · ${r.lines.map(l => `${l.name}${l.variantName ? ` (${l.variantName})` : ""} × ${l.quantity}`).join(", ")}` : ""}
                {r.restock ? " · back in stock" : ""}
              </p>
              {r.reason ? <p className="text-xs text-gray-600">{r.reason}</p> : null}
              {r.error ? <p className="text-xs text-red-700">{r.error}</p> : null}
              {r.saleReturnId ? <p className="text-xs text-gray-500">POS sale return #{r.saleReturnId}</p> : null}
              {r.posError ? <p className="text-xs text-amber-700">Not recorded in the POS: {r.posError}</p> : null}
            </li>
          ))}
        </ul>
      ) : refunds ? (
        <p className="mb-2 text-gray-500">No refunds.</p>
      ) : null}

      {remaining <= 0 ? (
        <p className="text-gray-500">This order has been fully refunded.</p>
      ) : !open ? (
        <button type="button" className={button} onClick={() => setOpen(true)}>
          Refund…
        </button>
      ) : (
        <div className="space-y-3 rounded border p-3">
          <p className="text-xs text-gray-500">
            {card
              ? "The money goes back to the customer's card through Stripe."
              : "Pay on delivery: give the money back yourself; this records it."}{" "}
            Up to {money(remaining)} can be refunded.
          </p>
          <fieldset>
            <legend className="mb-1 text-xs font-medium uppercase text-gray-500">Items returned (optional)</legend>
            <ul className="space-y-1">
              {lines.map(l => (
                <li key={l.key} className="flex items-center justify-between gap-2">
                  <span className={l.left ? "" : "text-gray-400"}>
                    {l.name}
                    {l.variantName ? ` · ${l.variantName}` : ""} <span className="text-gray-500">({money(l.unitPrice)})</span>
                  </span>
                  <select
                    aria-label={`Quantity of ${l.name} returned`}
                    className="rounded border px-2 py-1"
                    value={quantities[l.key] ?? 0}
                    disabled={!l.left}
                    onChange={e => setQuantities(q => ({ ...q, [l.key]: Number(e.target.value) }))}
                  >
                    {Array.from({ length: l.left + 1 }, (_, n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
          </fieldset>
          {hasItems ? (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={restock} onChange={e => setRestock(e.target.checked)} />
              Put the returned items back in stock
            </label>
          ) : null}
          <label className="block">
            <span className="mb-1 block font-medium">Amount to refund</span>
            <input
              type="number"
              min="0.01"
              step="0.01"
              max={remaining}
              className="w-full rounded border px-2 py-1.5"
              value={effectiveAmount}
              onChange={e => {
                setAmountTouched(true);
                setAmount(e.target.value);
              }}
            />
            <span className="mt-1 block text-xs text-gray-500">Add delivery or a goodwill amount by typing your own figure.</span>
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">Reason (optional, shown to you only)</span>
            <input className="w-full rounded border px-2 py-1.5" maxLength={500} value={reason} onChange={e => setReason(e.target.value)} />
          </label>
          {error ? (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <button type="button" className={primaryButton} disabled={busy} onClick={submit}>
              {busy ? "Refunding…" : `Refund ${effectiveAmount && Number(effectiveAmount) > 0 ? money(Number(effectiveAmount)) : ""}`.trim()}
            </button>
            <button type="button" className={button} disabled={busy} onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
          <p className="text-xs text-gray-500">The customer is emailed. If the order is in your POS, a sale return is recorded there too.</p>
        </div>
      )}
    </div>
  );
}
