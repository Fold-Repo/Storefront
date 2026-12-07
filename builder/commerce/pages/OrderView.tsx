import { formatPrice } from "../../catalogApi";
import type { StorefrontOrder } from "../../types";

/** Order confirmation, reached from the link returned at checkout. */
export function OrderView({ order, storeName }: { order: StorefrontOrder; storeName: string }) {
  const money = (n: number) => formatPrice(n, order.currency);
  const a = order.shippingAddress;
  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <div className="mb-8 text-center">
        <div
          aria-hidden
          className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full text-2xl"
          style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)" }}
        >
          ✓
        </div>
        <h1 className="text-3xl font-bold">Thank you, {order.customer.name.split(" ")[0]}!</h1>
        <p className="mt-2" style={{ color: "var(--sf-muted)" }}>
          Order <strong>#{order.number}</strong> has been placed. {storeName} will contact you at {order.customer.email} to confirm it.
        </p>
        <p className="mt-1 text-sm" style={{ color: "var(--sf-muted)" }}>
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
          <div className="flex justify-between">
            <dt>{order.deliveryMethod.label}</dt>
            <dd>{order.shipping ? money(order.shipping) : "Free"}</dd>
          </div>
          <div className="flex justify-between text-base font-bold">
            <dt>Total</dt>
            <dd>{money(order.total)}</dd>
          </div>
        </dl>
      </section>

      <div className="mt-6 grid gap-6 text-sm sm:grid-cols-2">
        <div>
          <h2 className="mb-1 font-semibold">Payment</h2>
          <p style={{ color: "var(--sf-muted)" }}>
            {order.paymentStatus === "paid" ? "Paid" : "Pay on delivery or collection"}
          </p>
        </div>
        {a ? (
          <div>
            <h2 className="mb-1 font-semibold">Delivering to</h2>
            <p className="whitespace-pre-line" style={{ color: "var(--sf-muted)" }}>
              {[order.customer.name, a.line1, a.line2, [a.city, a.postcode].filter(Boolean).join(" "), a.country].filter(Boolean).join("\n")}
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
