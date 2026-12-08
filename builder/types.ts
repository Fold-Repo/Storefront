/**
 * Storefront v2 builder types.
 * A page is a Puck document (JSON): root props carry the theme, `content`
 * is the ordered list of sections. Data-bound sections (e.g. ProductGrid)
 * receive live catalog data through Puck `resolveData`, in the editor and on
 * the server, so the editor shows exactly what ships.
 */

import type { Data } from "@puckeditor/core";

export type ThemePresetId = "classic" | "midnight" | "sunset" | "forest" | "minimal";
export type FontId = "inter" | "poppins" | "playfair" | "dm-sans" | "space-grotesk";
export type RadiusId = "none" | "small" | "medium" | "large";

export interface ThemeSettings {
  preset: ThemePresetId;
  /** Overrides the preset primary colour when set (hex). */
  primaryColor?: string;
  font?: FontId;
  radius?: RadiusId;
}

export interface ThemeTokens {
  primary: string;
  primaryContrast: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  fontFamily: string;
  radius: string;
}

export interface RootProps {
  /** Page <title>. */
  title?: string;
  /** Meta description for search results and link previews. */
  description?: string;
  /** Image used when the page is shared on social media. */
  ogImage?: string;
  /** Ask search engines not to index this page. */
  noIndex?: boolean;
  theme?: ThemeSettings;
}

export type PageDocument = Data<Record<string, Record<string, unknown>>, RootProps>;

/** Passed to every resolveData call and render (editor and server). */
export interface BuilderMetadata {
  /** Storefront handle (subdomain) or custom domain used by the public API. */
  storefrontKey: string;
  /** Store header/footer data; the page root renders the header and footer from it. */
  store?: StoreChromeData;
}

export interface StoreChromeData {
  name: string;
  logo: string | null;
  navigation: Navigation;
  /** Shoppers can sign in (adds an account link to the header). */
  accounts?: boolean;
}

/** A menu link. Top-level items may have one level of children (then href is optional). */
export interface MenuItem {
  label: string;
  href?: string;
  children?: MenuItem[];
}

export interface Navigation {
  header: MenuItem[];
  footer: MenuItem[];
}

export const EMPTY_NAVIGATION: Navigation = { header: [], footer: [] };

/** A published snapshot of a page (version history). */
export interface PageVersion {
  version: number;
  title: string | null;
  publishedAt: string | null;
  /** The version shoppers see now. */
  isLive: boolean;
}

/** Draft page served to a preview link. */
export interface PreviewPage {
  path: string;
  title: string | null;
  version: number;
  data: PageDocument;
  theme: ThemeSettings | null;
  navigation: Navigation;
}

export interface CatalogImage {
  url: string;
  alt: string;
}

export interface CatalogCategory {
  id: number;
  slug: string;
  name: string;
  image: string | null;
}

export interface CatalogProduct {
  id: number;
  slug: string;
  name: string;
  type: "simple" | "variation";
  price: number | null;
  priceRange: { min: number | null; max: number | null };
  currency: string | null;
  image: string | null;
  images: CatalogImage[];
  category: CatalogCategory | null;
  brand: string | null;
}

export interface CatalogVariant {
  id: number;
  /** e.g. "Size: M" */
  name: string;
  option: { type: string | null; value: string | null };
  sku: string | null;
  price: number | null;
  /** null when stock is not tracked. */
  inStock: boolean | null;
}

/** Product detail (GET /products/:slug). */
export interface CatalogProductDetail extends CatalogProduct {
  description: string;
  sku: string | null;
  variants: CatalogVariant[];
}

export type CartLineProblem = "unavailable" | "choose_option" | "out_of_stock" | "insufficient_stock" | "no_price";

export interface CartLine {
  productId: number;
  variantId: number | null;
  quantity: number;
  slug: string | null;
  name: string;
  variantName: string | null;
  sku: string | null;
  image: string | null;
  unitPrice: number | null;
  lineTotal: number | null;
  /** Units in stock, or null when stock is not tracked. */
  available: number | null;
  problem: CartLineProblem | null;
}

/** Server cart, always priced from the live catalog. */
export interface Cart {
  token: string;
  currency: string | null;
  lines: CartLine[];
  itemCount: number;
  subtotal: number;
  canCheckout: boolean;
  /** Applied discount code. Older APIs omit it. */
  discount?: { code: string; amount: number } | null;
  /** A code on the cart that no longer applies, with the reason. */
  discountError?: { code: string; message: string } | null;
  /** Subtotal minus discount (delivery and tax come at checkout). */
  total?: number;
}

export interface DeliveryMethod {
  id: string;
  label: string;
  price: number;
  requiresAddress: boolean;
  /** ISO country codes it delivers to; empty = everywhere. */
  countries?: string[];
  /** Free when the (discounted) subtotal is at least this. */
  freeOver?: number | null;
}

/** In a checkout quote: the price after any free-delivery threshold. */
export interface QuotedDeliveryMethod extends DeliveryMethod {
  effectivePrice: number;
}

export interface TaxSettings {
  /** Percent, e.g. 20. */
  rate: number;
  /** Prices already include it (e.g. UK VAT); otherwise it is added at checkout. */
  included: boolean;
  label: string;
  /** Delivery is taxed too. */
  shipping: boolean;
}

export interface CheckoutQuote {
  currency: string | null;
  deliveryMethods: QuotedDeliveryMethod[];
  deliveryMethod: string | null;
  discountCode: string | null;
  discountError: { code: string; message: string } | null;
  canCheckout: boolean;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  taxIncluded: boolean;
  taxLabel: string | null;
  total: number;
}

export interface DiscountCode {
  id: number;
  code: string;
  type: "percent" | "fixed";
  value: number;
  minSubtotal: number | null;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  usedCount: number;
  active: boolean;
}

export type OrderStatus = "pending" | "processing" | "shipped" | "completed" | "cancelled";

/** An order as the merchant sees it. */
export interface MerchantOrder extends Omit<StorefrontOrder, "token" | "canPay"> {
  id: number;
  saleId: number | null;
  saleState: "creating" | "created" | "failed" | null;
}

/** A refund of an online order (money back, optionally with items returned to stock). */
export interface OrderRefund {
  id: number;
  amount: number;
  currency: string | null;
  reason: string | null;
  lines: { productId: number; variantId: number | null; name: string; variantName: string | null; unitPrice: number; quantity: number }[];
  restock: boolean;
  provider: "stripe" | "manual";
  status: "pending" | "succeeded" | "failed";
  error: string | null;
  saleReturnId: number | null;
  posError: string | null;
  createdAt: string | null;
}

export interface Address {
  line1: string;
  line2?: string;
  city: string;
  postcode?: string;
  country: string;
}

export interface StorefrontOrder {
  token: string;
  number: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  currency: string | null;
  lines: Omit<CartLine, "available" | "problem">[];
  subtotal: number;
  shipping: number;
  total: number;
  customer: { name: string; email: string; phone: string | null };
  shippingAddress: Address | null;
  deliveryMethod: DeliveryMethod;
  note: string | null;
  discountCode?: string | null;
  discount?: number;
  tax?: number;
  taxIncluded?: boolean;
  taxLabel?: string | null;
  /** When the payment was confirmed. Older APIs omit it. */
  paidAt?: string | null;
  /** True for an unpaid card order: the shopper can (re)start payment. */
  canPay?: boolean;
  /** Money given back so far; the order stays "paid". Older APIs omit it. */
  refundedTotal?: number;
  createdAt: string | null;
}

/** "card" = Stripe Checkout on the merchant's account; "manual" = pay on delivery or collection. */
export type PaymentMethod = "card" | "manual";

export interface CatalogPage<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; pages: number };
}

/** The merchant's own domain and what is left to set it up (GET /storefronts/:id/domain). */
export type DomainStatus = "none" | "pending" | "active" | "failed";

export interface DomainRecord {
  type: "CNAME" | "ALIAS" | "TXT";
  name: string;
  value: string;
  note: string | null;
}

export interface StoreDomain {
  /** False when the server has no domain provider configured. */
  available: boolean;
  domain: string | null;
  status: DomainStatus;
  /** A bare domain (yourshop.com), which needs an ALIAS record instead of a CNAME. */
  apex: boolean;
  target: string | null;
  records: DomainRecord[];
  message: string | null;
  checkedAt: string | null;
}

export interface StorefrontSummary {
  id: number;
  handle: string;
  customDomain: string | null;
  name: string;
  logo: string | null;
  currency: string | null;
  status: "active" | "inactive";
  /** Published store-wide theme (what shoppers see). */
  theme: ThemeSettings | null;
  /** Merchant only: theme being edited; becomes `theme` when a page is published. */
  themeDraft?: ThemeSettings | null;
  /** Merchant only: order updates on WhatsApp. */
  whatsapp?: WhatsAppSettings;
  /** Header and footer menus (live as soon as they are saved). Older APIs omit it. */
  navigation?: Navigation;
  /** Checkout options. Older APIs omit it. */
  checkout?: {
    deliveryMethods: DeliveryMethod[];
    paymentMethods: string[];
    tax?: TaxSettings | null;
    /** The store sends order updates on WhatsApp to shoppers who ask at checkout. */
    whatsappReceipts?: boolean;
  };
  /** Shopper accounts are available. Older APIs omit it. */
  accounts?: boolean;
  /** How shoppers sign in: an emailed one-time code, a password, or either. Older APIs omit it (password). */
  signIn?: SignInMethod;
}

export type SignInMethod = "code" | "password" | "both";

/** An address in a shopper's address book. */
export interface SavedAddress extends Address {
  id?: string;
  label?: string | null;
  name?: string | null;
  isDefault?: boolean;
}

export interface ShopperAccount {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  addresses: SavedAddress[];
  createdAt: string | null;
  /** False for accounts made by code sign-in that never set a password. */
  hasPassword?: boolean;
}

export interface ShopperOrderSummary {
  token: string;
  number: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  currency: string | null;
  total: number;
  refundedTotal?: number;
  itemCount: number;
  firstItem: { name: string; image: string | null } | null;
  createdAt: string | null;
}

export interface ShopperOrderPage {
  orders: ShopperOrderSummary[];
  meta: { page: number; limit: number; total: number; pages: number };
}

export interface BuilderPageRecord {
  id: number;
  path: string;
  title: string | null;
  version: number;
  publishedAt: string | null;
  updatedAt: string | null;
  hasUnpublishedChanges: boolean;
  draft?: PageDocument;
}

// ---------- Catalog management (builder) ----------

export type ProductStatus = "active" | "inactive";

/** Merchant view of a product: hidden products, stock and status included. */
export interface AdminProduct {
  id: number;
  slug: string;
  name: string;
  type: "simple" | "variation";
  status: ProductStatus;
  price: number | null;
  priceRange: { min: number | null; max: number | null };
  /** null when stock is not tracked. */
  stock: number | null;
  sku: string | null;
  description: string;
  category: { id: number; name: string | null } | null;
  image: string | null;
  images: string[];
  variants: { id: number; name: string; type: string; value: string; sku: string | null; price: number | null; stock: number | null }[];
}

export interface AdminProductInput {
  name?: string;
  price?: number;
  categoryId?: number;
  stock?: number | null;
  sku?: string | null;
  description?: string | null;
  status?: ProductStatus;
  images?: string[];
  /** Makes it a product with variants; price and stock then live on each variant. */
  variants?: { id?: number; type: string; value: string; sku?: string | null; price: number; stock: number | null }[];
}

export interface AdminCategory extends CatalogCategory {
  productCount: number;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

/** Order receipts on WhatsApp, sent with the merchant's approved utility template. */
export interface WhatsAppSettings {
  receipts: boolean;
  template: string | null;
  language: string;
}

/** A message a shopper sent through a store's contact form. */
export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  /** Page the form was on, e.g. "/contact". */
  pagePath: string | null;
  read: boolean;
  createdAt: string;
}

export interface ContactMessagePage {
  messages: ContactMessage[];
  total: number;
  unread: number;
  page: number;
  pageSize: number;
}

/**
 * A template kept in the database (GET /storefront-templates): shared with
 * every store (added by platform admins) or the merchant's own.
 * `template` is the StoreTemplate body (theme, categorySlots, pages, navigation).
 */
export interface StoredTemplate {
  id: number;
  name: string;
  niche: string;
  tagline: string;
  shared: boolean;
  mine: boolean;
  status: "published" | "hidden";
  template: unknown;
  createdAt: string;
}

export interface StoredTemplateInput {
  name: string;
  niche: string;
  tagline?: string;
  template: unknown;
  /** Platform admins only: show it to every store. */
  shared?: boolean;
  status?: "published" | "hidden";
}

/** AI design credits (GET /storefront-ai/credits). */
export interface AiCreditPack {
  id: string;
  credits: number;
  amountMinor: number;
  currency: string;
}

export interface AiCredits {
  /** Monthly credits from the plan; they reset on the 1st. */
  allowance: number;
  included: number;
  /** Bought in packs; they don't expire. */
  purchased: number;
  total: number;
  spentThisMonth: number;
  monthlyCap: number;
  /** The first whole-store design is free. */
  firstSiteFree: boolean;
  prices: { action: "site" | "page" | "section"; credits: number }[];
  /** Empty when this server doesn't sell packs. */
  packs: AiCreditPack[];
}
