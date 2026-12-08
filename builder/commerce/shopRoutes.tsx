/**
 * Built-in shop pages for v2 stores (stores with a published builder home page):
 * /products, /products/:slug, /cart, /checkout, /orders/:token, and (when the
 * store has shopper accounts) /account and /account/reset.
 * A page the merchant built at the same path in the builder wins over these.
 */

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { catalogApi, type ProductQuery } from "../catalogApi";
import { DEFAULT_DELIVERY } from "./defaults";
import { EMPTY_NAVIGATION, type PaymentMethod, type StorefrontSummary } from "../types";
import { AccountPage, ResetPasswordPage } from "./pages/AccountPage";
import { CartPageView } from "./pages/CartPageView";
import { CheckoutForm } from "./pages/CheckoutForm";
import { OrderView } from "./pages/OrderView";
import { ProductDetail } from "./pages/ProductDetail";
import { ProductList } from "./pages/ProductList";
import { ShopFrame } from "./pages/ShopFrame";

type SearchParams = Record<string, string | string[] | undefined>;

type ShopRoute =
  | { kind: "products" }
  | { kind: "product"; slug: string }
  | { kind: "cart" }
  | { kind: "checkout" }
  | { kind: "order"; token: string }
  | { kind: "account" }
  | { kind: "account-reset" };

export function matchShopRoute(path: string): ShopRoute | null {
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 1 && parts[0] === "products") return { kind: "products" };
  if (parts.length === 2 && parts[0] === "products") return { kind: "product", slug: parts[1] };
  if (parts.length === 1 && parts[0] === "cart") return { kind: "cart" };
  if (parts.length === 1 && parts[0] === "checkout") return { kind: "checkout" };
  if (parts.length === 2 && parts[0] === "orders") return { kind: "order", token: parts[1] };
  if (parts.length === 1 && parts[0] === "account") return { kind: "account" };
  if (parts.length === 2 && parts[0] === "account" && parts[1] === "reset") return { kind: "account-reset" };
  return null;
}

/** A store uses v2 shop pages once its builder home page is published. */
async function isV2Store(key: string) {
  return Boolean(await catalogApi.publishedPage(key, "/", { revalidate: 300 }).catch(() => null));
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) || undefined;

/**
 * Renders a built-in shop page, or returns null when the path is not one
 * (or the store is not a v2 store). `notFound` is called for missing products/orders.
 */
export async function renderShopPage(
  key: string,
  path: string,
  searchParams: SearchParams,
  notFound: () => never,
): Promise<ReactNode | null> {
  const route = matchShopRoute(path);
  if (!route || !(await isV2Store(key))) return null;

  const storefront = await catalogApi.storefront(key, { revalidate: 300 }).catch(() => null);
  if (!storefront) return null;
  if ((route.kind === "account" || route.kind === "account-reset") && !storefront.accounts) return null;
  const frame = (children: ReactNode) => (
    <ShopFrame
      storefrontKey={key}
      currency={storefront.currency}
      theme={storefront.theme ?? undefined}
      store={{
        name: storefront.name,
        logo: storefront.logo,
        navigation: storefront.navigation ?? EMPTY_NAVIGATION,
        accounts: Boolean(storefront.accounts),
      }}
    >
      {children}
    </ShopFrame>
  );

  switch (route.kind) {
    case "products": {
      const categorySlug = first(searchParams.category);
      const q = first(searchParams.q)?.slice(0, 100);
      const sort = first(searchParams.sort) as ProductQuery["sort"];
      const page = Math.max(1, Number(first(searchParams.page)) || 1);
      const [result, categories] = await Promise.all([
        catalogApi.products(key, { category: categorySlug, q, sort, page, limit: 24 }),
        catalogApi.categories(key).catch(() => []),
      ]);
      const category = categorySlug ? (categories.find(c => c.slug === categorySlug) ?? null) : null;
      return frame(<ProductList result={result} categories={categories} category={category} query={{ q, sort, page }} />);
    }
    case "product": {
      const product = await catalogApi.product(key, route.slug).catch(() => null);
      if (!product) notFound();
      return frame(<ProductDetail product={product} />);
    }
    case "cart":
      return frame(<CartPageView />);
    case "checkout":
      return frame(
        <CheckoutForm
          deliveryMethods={deliveryMethodsOf(storefront)}
          paymentMethods={paymentMethodsOf(storefront)}
          storeName={storefront.name}
          accounts={Boolean(storefront.accounts)}
          whatsappReceipts={Boolean(storefront.checkout?.whatsappReceipts)}
        />,
      );
    case "order": {
      // ?payment=return|cancelled|failed is set by the payment page redirect (or by checkout when payment could not start).
      const payment = first(searchParams.payment);
      let order;
      try {
        order = await catalogApi.order(key, route.token, { check: payment === "return" });
      } catch (error) {
        // The order exists but couldn't be loaded (API down or busy): say so instead of "not found",
        // so a shopper who just paid doesn't think their order is gone.
        console.error("storefront order load failed", error);
        return frame(<OrderUnavailable />);
      }
      if (!order) notFound();
      return frame(<OrderView order={order} storeName={storefront.name} storefrontKey={key} payment={payment} />);
    }
    case "account":
      return frame(
        <AccountPage
          storefrontKey={key}
          storeName={storefront.name}
          next={first(searchParams.next)}
          signInMethod={storefront.signIn ?? "password"}
          linkToken={first(searchParams.signin)}
        />,
      );
    case "account-reset":
      return frame(<ResetPasswordPage storefrontKey={key} token={first(searchParams.token)} />);
  }
}

function OrderUnavailable() {
  return (
    <div className="mx-auto max-w-xl px-6 py-16 text-center">
      <h1 className="text-2xl font-semibold">We couldn&apos;t load your order just now</h1>
      <p className="mt-3 opacity-80">
        Your order and any payment are safe. Please refresh this page in a moment.
      </p>
      {/* A plain link re-requests the page, so a paid order is checked again. */}
      <a href="" className="mt-6 inline-block rounded px-5 py-2.5 font-semibold underline">
        Refresh
      </a>
    </div>
  );
}

function paymentMethodsOf(storefront: StorefrontSummary): PaymentMethod[] {
  const methods = (storefront.checkout?.paymentMethods ?? []).filter((m): m is PaymentMethod => m === "card" || m === "manual");
  return methods.length ? methods : ["manual"];
}

function deliveryMethodsOf(storefront: StorefrontSummary) {
  const methods = storefront.checkout?.deliveryMethods;
  return methods?.length ? methods : DEFAULT_DELIVERY;
}

/** Titles for the built-in pages; cart, checkout and orders are never indexed. */
export async function shopPageMetadata(key: string, path: string): Promise<Metadata | null> {
  const route = matchShopRoute(path);
  if (!route || !(await isV2Store(key))) return null;
  const storefront = await catalogApi.storefront(key, { revalidate: 300 }).catch(() => null);
  const store = storefront?.name;
  const title = (page: string) => ({ absolute: store ? `${page} | ${store}` : page });
  const privatePage = { index: false, follow: false };
  switch (route.kind) {
    case "products":
      return { title: title("Shop") };
    case "product": {
      const product = await catalogApi.product(key, route.slug).catch(() => null);
      if (!product) return { title: title("Product not found") };
      const description = product.description?.slice(0, 160) || undefined;
      const images = product.image ? [{ url: product.image }] : undefined;
      return { title: title(product.name), description, openGraph: { title: product.name, description, images, siteName: store } };
    }
    case "cart":
      return { title: title("Cart"), robots: privatePage };
    case "checkout":
      return { title: title("Checkout"), robots: privatePage };
    case "order":
      return { title: title("Your order"), robots: privatePage };
    case "account":
      return { title: title("Your account"), robots: privatePage };
    case "account-reset":
      return { title: title("Reset your password"), robots: privatePage, referrer: "no-referrer" };
  }
}
