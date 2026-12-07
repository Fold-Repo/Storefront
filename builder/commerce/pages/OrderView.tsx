import type { ReactNode } from "react";
import { formatPrice } from "../../catalogApi";
import { countryName } from "../countries";
import { PayButton } from "../PayButton";
import type { StorefrontOrder } from "../../types";

/** Order page, reached from the link returned at checkout (and from the payment page's redirect). */
export function OrderView({
  order,
  storeName,
  storefrontKey,
  payment,
}: {
  order: StorefrontOrder;
  storeName: string;
  storefrontKey: string;
  /** From ?payment=: "return" (back from paying), "cancelled", or "failed" (payment page did not open). */
  payment?: string;
}) {
  const money = (n: number) => formatPrice(n, order.currency);
  const a = order.shippingAddress;
  const firstName = order.customer.name.split(" ")[0];
  const paid = order.paymentStatus === "paid";
  const refunded = order.refundedTotal ?? 0;
  const awaitingCard = Boolean(order.canPay);
  const confirming = awaitingCard && payment === "return";
  const tokenPath = `/orders/${encodeURIComponent(order.token)}`;

  let heading: string;
  let message: ReactNode;
  if (paid) {
    heading = `Thank you, ${firstName}!`;
    message = (
      <>
        Order <strong>#{order.number}</strong> is paid. {storeName} will be in touch at {order.customer.email}.
      </>
    );
  } else if (confirming) {
    heading = "Confirming your payment…";
    message = <>This usually takes a few seconds. Refresh this page if it doesn&apos;t update.</>;
  } else if (awaitingCard) {
    heading = "Your order is waiting for payment";
    message =
      payment === "cancelled" ? (
        <>Payment was cancelled. Order <strong>#{order.number}</strong> is saved: pay whenever you&apos;re ready.</>
      ) : payment === "failed" ? (
        <>We couldn&apos;t open the payment page. Order <strong>#{order.number}</strong> is saved: please try again.</>
      ) : (
        <>Order <strong>#{order.number}</strong> is saved. Pay by card to complete it.</>
      );
  } else {
    heading = `Thank you, ${firstName}!`;
    message = (
      <>
        Order <strong>#{order.number}</strong> has been placed. {storeName} will contact you at {order.customer.email} to confirm it.
      </>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <div className="mb-8 text-center">
        <div
          aria-hidden
          className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full text-2xl"
          style={
            awaitingCard
              ? { border: "2px solid var(--sf-primary)", color: "var(--sf-primary)" }
              : { background: "var(--sf-primary)", color: "var(--sf-primary-contrast)" }
          }
        >
          {awaitingCard ? "…" : "✓"}
        </div>
        <h1 className="text-3xl font-bold">{heading}</h1>
        <p className="mt-2" style={{ color: "var(--sf-muted)" }}>
          {message}
        </p>
        {confirming ? (
          <a href={`${tokenPath}?payment=return`} className="mt-4 inline-block underline">
            Refresh
          </a>
        ) : awaitingCard ? (
          <div className="mt-5 flex justify-center">
            <PayButton storefrontKey={storefrontKey} orderToken={order.token} label={`Pay ${money(order.total)}`} />
          </div>
        ) : null}
        <p className="mt-3 text-sm" style={{ color: "var(--sf-muted)" }}>
          Keep this page&apos;s link to check your order later.
        </p>
      </div>

      <section className="border p-5" style={{ borderColor: "var(--sf-border)", borderRadius: "var(--sf-radius)" }}>
        <h2 className="mb-3 font-semibold">Items</h2>
        <ul className="divide-y text-sm" style={{ borderColor: "var(--sf-border)" }}>
          {order.lines.map((l, i) => (
            <li key={i} className="flex justify-between gap-3 py-2" style={{ borderColor: "var(--sf-border)" }}>
              <span>
                {l.name}
                {l.variantName ? <span style={{ color: "var(--sf-muted)" }}> · {l.variantName}</span> : null} × {l.quantity}
              </span>
              <span>{l.lineTotal !== null ? money(l.lineTotal) : ""}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 border-t pt-3 text-sm" style={{ borderColor: "var(--sf-border)" }}>
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{money(order.subtotal)}</dd>
          </div>
          {order.discount ? (
            <div className="flex justify-between">
              <dt>Discount{order.discountCode ? ` (${order.discountCode})` : ""}</dt>
              <dd>−{money(order.discount)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt>{order.deliveryMethod.label}</dt>
            <dd>{order.shipping ? money(order.shipping) : "Free"}</dd>
          </div>
          {order.tax && !order.taxIncluded ? (
            <div className="flex justify-between">
              <dt>{order.taxLabel ?? "Tax"}</dt>
              <dd>{money(order.tax)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between text-base font-bold">
            <dt>Total</dt>
            <dd>{money(order.total)}</dd>
          </div>
          {order.tax && order.taxIncluded ? (
            <div className="flex justify-between text-xs" style={{ color: "var(--sf-muted)" }}>
              <dt>Includes {order.taxLabel ?? "tax"}</dt>
              <dd>{money(order.tax)}</dd>
            </div>
          ) : null}
          {refunded ? (
            <div className="flex justify-between font-medium">
              <dt>Refunded</dt>
              <dd>−{money(refunded)}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      <div className="mt-6 grid gap-6 text-sm sm:grid-cols-2">
        <div>
          <h2 className="mb-1 font-semibold">Payment</h2>
          <p style={{ color: "var(--sf-muted)" }}>
            {refunded
              ? refunded >= order.total
                ? "Refunded"
                : `Paid, ${money(refunded)} refunded`
              : paid
              ? order.paymentMethod === "card"
                ? "Paid by card"
                : "Paid"
              : order.paymentMethod === "card"
                ? "Card payment pending"
                : "Pay on delivery or collection"}
          </p>
        </div>
        {a ? (
          <div>
            <h2 className="mb-1 font-semibold">Delivering to</h2>
            <p className="whitespace-pre-line" style={{ color: "var(--sf-muted)" }}>
              {[order.customer.name, a.line1, a.line2, [a.city, a.postcode].filter(Boolean).join(" "), countryName(a.country)]
                .filter(Boolean)
                .join("\n")}
            </p>
          </div>
        ) : null}
      </div>

      <div className="mt-10 text-center">
        <a href="/products" className="underline">
          Continue shopping
        </a>
      </div>
    </div>
  );
}
