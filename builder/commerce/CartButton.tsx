"use client";

import { useCart } from "./CartProvider";

function BagIcon() {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 7h12l-1 13H7L6 7Z" />
      <path d="M9 7a3 3 0 0 1 6 0" />
    </svg>
  );
}

/** Header cart button. Outside a store page (builder canvas) it is a plain link to /cart. */
export function CartButton() {
  const cart = useCart();
  const count = cart?.cart?.itemCount ?? 0;
  const label = count ? `Cart, ${count} item${count === 1 ? "" : "s"}` : "Cart";
  const className = "relative inline-flex h-10 w-10 items-center justify-center rounded-full hover:opacity-70";
  const badge = count ? (
    <span
      aria-hidden
      className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full px-1 text-center text-[11px] font-bold leading-5"
      style={{ background: "var(--sf-primary)", color: "var(--sf-primary-contrast)" }}
    >
      {count > 99 ? "99+" : count}
    </span>
  ) : null;

  if (!cart) {
    return (
      <a href="/cart" aria-label="Cart" className={className}>
        <BagIcon />
      </a>
    );
  }
  return (
    <button type="button" aria-label={label} className={className} onClick={() => cart.setDrawerOpen(true)}>
      <BagIcon />
      {badge}
    </button>
  );
}
