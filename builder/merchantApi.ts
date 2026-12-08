/**
 * Merchant (authenticated) builder API, used by the dashboard builder only.
 * Backend: /api/v1/storefronts/...
 */

import { isAxiosError } from "axios";
import apiClient from "@/lib/apiClient";
import type {
  AiCredits,
  SignInMethod,
  AdminCategory,
  AdminProduct,
  AdminProductInput,
  BuilderPageRecord,
  ContactMessage,
  ContactMessagePage,
  DeliveryMethod,
  DiscountCode,
  MerchantOrder,
  OrderRefund,
  Navigation,
  OrderStatus,
  PageDocument,
  PageMeta,
  ProductStatus,
  PageVersion,
  StoreDomain,
  StorefrontSummary,
  StoredTemplate,
  StoredTemplateInput,
  TaxSettings,
  ThemeSettings,
  WhatsAppSettings,
} from "./types";

export type DiscountInput = Partial<Omit<DiscountCode, "id" | "usedCount">>;

type Envelope<T> = { data: T };

export const merchantApi = {
  async listStorefronts() {
    return (await apiClient.get<Envelope<StorefrontSummary[]>>("/storefronts")).data.data;
  },

  /** A business has one store; the API refuses a second (409 STORE_EXISTS). */
  async createStorefront(input: { handle: string; name?: string; currency?: string }) {
    return (await apiClient.post<Envelope<StorefrontSummary>>("/storefronts", input)).data.data;
  },

  /**
   * Deletes one of a business's extra stores (made before the one-store rule), with its pages.
   * The API refuses the last store and any store with orders or a connected domain.
   */
  async removeStorefront(storefrontId: number) {
    await apiClient.delete(`/storefronts/${storefrontId}`);
  },

  async setStorefrontStatus(storefrontId: number, status: "active" | "inactive") {
    return (await apiClient.patch<Envelope<StorefrontSummary>>(`/storefronts/${storefrontId}`, { status })).data.data;
  },

  /** Saves the store-wide theme as a draft; publishing any page makes it live. */
  async saveThemeDraft(storefrontId: number, theme: ThemeSettings) {
    return (await apiClient.patch<Envelope<StorefrontSummary>>(`/storefronts/${storefrontId}`, { theme_draft: theme })).data.data;
  },

  async listPages(storefrontId: number) {
    return (await apiClient.get<Envelope<BuilderPageRecord[]>>(`/storefronts/${storefrontId}/pages`)).data.data;
  },

  /** Returns null when the page has never been saved. */
  async getPage(storefrontId: number, path: string) {
    try {
      return (await apiClient.get<Envelope<BuilderPageRecord>>(`/storefronts/${storefrontId}/pages`, { params: { path } })).data.data;
    } catch (error) {
      if (httpStatus(error) === 404) return null;
      throw error;
    }
  },

  async saveDraft(storefrontId: number, path: string, data: PageDocument, title?: string) {
    return (
      await apiClient.put<Envelope<BuilderPageRecord>>(`/storefronts/${storefrontId}/pages`, { data, title }, { params: { path } })
    ).data.data;
  },

  async publish(storefrontId: number, path: string) {
    return (
      await apiClient.post<Envelope<BuilderPageRecord>>(`/storefronts/${storefrontId}/pages/publish`, {}, { params: { path } })
    ).data.data;
  },

  /** Published versions of a page, newest first. */
  async listVersions(storefrontId: number, path: string) {
    return (await apiClient.get<Envelope<PageVersion[]>>(`/storefronts/${storefrontId}/pages/versions`, { params: { path } })).data.data;
  },

  /** Copies a published version into the draft (it is not published). Returns the page with its new draft. */
  async restoreVersion(storefrontId: number, path: string, version: number) {
    return (
      await apiClient.post<Envelope<BuilderPageRecord>>(
        `/storefronts/${storefrontId}/pages/versions/${version}/restore`,
        {},
        { params: { path } },
      )
    ).data.data;
  },

  /** Token for a draft preview link (valid 24 hours). */
  async createPreviewToken(storefrontId: number) {
    return (await apiClient.post<Envelope<{ token: string; expiresAt: string }>>(`/storefronts/${storefrontId}/preview-token`, {})).data
      .data;
  },

  /** Saves the header and footer menus; they are live at once. */
  async saveNavigation(storefrontId: number, navigation: Navigation) {
    return (await apiClient.patch<Envelope<StorefrontSummary>>(`/storefronts/${storefrontId}`, { navigation })).data.data;
  },

  async getStorefront(storefrontId: number) {
    const list = await merchantApi.listStorefronts();
    return list.find(s => s.id === storefrontId) ?? null;
  },

  // ---------- Checkout settings ----------

  async saveCheckoutSettings(storefrontId: number, input: { deliveryMethods?: DeliveryMethod[]; tax?: TaxSettings | null }) {
    const body: Record<string, unknown> = {};
    if (input.deliveryMethods) body.delivery_methods = input.deliveryMethods;
    if (input.tax !== undefined) body.tax = input.tax ?? { rate: 0 };
    return (await apiClient.patch<Envelope<StorefrontSummary>>(`/storefronts/${storefrontId}`, body)).data.data;
  },

  /** How shoppers sign in to the store: emailed code, password, or either. */
  async getDomain(storefrontId: number) {
    return (await apiClient.get<Envelope<StoreDomain>>(`/storefronts/${storefrontId}/domain`)).data.data;
  },

  async connectDomain(storefrontId: number, domain: string) {
    return (await apiClient.post<Envelope<StoreDomain>>(`/storefronts/${storefrontId}/domain`, { domain })).data.data;
  },

  async disconnectDomain(storefrontId: number) {
    return (await apiClient.delete<Envelope<StoreDomain>>(`/storefronts/${storefrontId}/domain`)).data.data;
  },

  async saveSignInMethod(storefrontId: number, signIn: SignInMethod) {
    return (await apiClient.patch<Envelope<StorefrontSummary>>(`/storefronts/${storefrontId}`, { sign_in: signIn })).data.data;
  },

  async saveWhatsAppSettings(storefrontId: number, whatsapp: WhatsAppSettings) {
    return (await apiClient.patch<Envelope<StorefrontSummary>>(`/storefronts/${storefrontId}`, { whatsapp })).data.data;
  },

  async listDiscounts(storefrontId: number) {
    return (await apiClient.get<Envelope<DiscountCode[]>>(`/storefronts/${storefrontId}/discounts`)).data.data;
  },

  async createDiscount(storefrontId: number, input: DiscountInput) {
    return (await apiClient.post<Envelope<DiscountCode>>(`/storefronts/${storefrontId}/discounts`, input)).data.data;
  },

  async updateDiscount(storefrontId: number, id: number, input: DiscountInput) {
    return (await apiClient.patch<Envelope<DiscountCode>>(`/storefronts/${storefrontId}/discounts/${id}`, input)).data.data;
  },

  async deleteDiscount(storefrontId: number, id: number) {
    await apiClient.delete(`/storefronts/${storefrontId}/discounts/${id}`);
  },

  // ---------- Products & categories ----------

  async listProducts(storefrontId: number, query: { q?: string; category?: number; status?: ProductStatus; page?: number } = {}) {
    return (
      await apiClient.get<Envelope<{ products: AdminProduct[]; meta: PageMeta }>>(`/storefronts/${storefrontId}/catalog/products`, {
        params: query,
      })
    ).data.data;
  },

  async getProduct(storefrontId: number, id: number) {
    return (await apiClient.get<Envelope<AdminProduct>>(`/storefronts/${storefrontId}/catalog/products/${id}`)).data.data;
  },

  async createProduct(storefrontId: number, input: AdminProductInput) {
    return (await apiClient.post<Envelope<AdminProduct>>(`/storefronts/${storefrontId}/catalog/products`, input)).data.data;
  },

  async updateProduct(storefrontId: number, id: number, input: AdminProductInput) {
    return (await apiClient.patch<Envelope<AdminProduct>>(`/storefronts/${storefrontId}/catalog/products/${id}`, input)).data.data;
  },

  async listCategories(storefrontId: number) {
    return (await apiClient.get<Envelope<AdminCategory[]>>(`/storefronts/${storefrontId}/catalog/categories`)).data.data;
  },

  async createCategory(storefrontId: number, input: { name: string; image?: string | null }) {
    return (await apiClient.post<Envelope<AdminCategory>>(`/storefronts/${storefrontId}/catalog/categories`, input)).data.data;
  },

  async updateCategory(storefrontId: number, id: number, input: { name?: string; image?: string | null }) {
    return (await apiClient.patch<Envelope<AdminCategory>>(`/storefronts/${storefrontId}/catalog/categories/${id}`, input)).data.data;
  },

  async deleteCategory(storefrontId: number, id: number) {
    await apiClient.delete(`/storefronts/${storefrontId}/catalog/categories/${id}`);
  },

  async listTemplates() {
    return (await apiClient.get<Envelope<StoredTemplate[]>>("/storefront-templates")).data.data;
  },

  async createTemplate(input: StoredTemplateInput) {
    return (await apiClient.post<Envelope<StoredTemplate>>("/storefront-templates", input)).data.data;
  },

  async updateTemplate(id: number, input: Partial<StoredTemplateInput>) {
    return (await apiClient.patch<Envelope<StoredTemplate>>(`/storefront-templates/${id}`, input)).data.data;
  },

  async deleteTemplate(id: number) {
    await apiClient.delete(`/storefront-templates/${id}`);
  },

  async getAiCredits() {
    return (await apiClient.get<Envelope<AiCredits>>("/storefront-ai/credits")).data.data;
  },

  /** Starts Stripe Checkout for a credit pack; the browser goes to the returned url. */
  async buyAiCredits(packId: string, returnUrl: string) {
    return (await apiClient.post<Envelope<{ url: string }>>("/storefront-ai/credits/checkout", { packId, returnUrl })).data.data;
  },

  /** After Checkout: adds the pack's credits once it is paid. */
  async confirmAiCredits(sessionId: string) {
    return (await apiClient.post<Envelope<{ granted: number; pending?: boolean; total: number }>>("/storefront-ai/credits/confirm", { sessionId })).data.data;
  },

  async listMessages(storefrontId: number, { page = 1, unread = false }: { page?: number; unread?: boolean } = {}) {
    return (
      await apiClient.get<Envelope<ContactMessagePage>>(`/storefronts/${storefrontId}/messages`, { params: { page, unread: unread || undefined } })
    ).data.data;
  },

  async setMessageRead(storefrontId: number, id: number, read: boolean) {
    return (await apiClient.patch<Envelope<ContactMessage>>(`/storefronts/${storefrontId}/messages/${id}`, { read })).data.data;
  },

  async deleteMessage(storefrontId: number, id: number) {
    await apiClient.delete(`/storefronts/${storefrontId}/messages/${id}`);
  },

  /** Drops the live store's cached pages and catalog so changes show on the next visit. */
  async refreshLiveStore(storefrontId: number, token: string | null | undefined, domains: string[] = []) {
    if (!token) return;
    await fetch("/api/storefront-v2/revalidate", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ storefrontId, domains }),
    }).catch(() => undefined);
  },

  // ---------- Online orders ----------

  async listOrders(storefrontId: number, page = 1, limit = 20) {
    return (
      await apiClient.get<Envelope<{ orders: MerchantOrder[]; meta: { page: number; limit: number; total: number; pages: number } }>>(
        `/storefronts/${storefrontId}/orders`,
        { params: { page, limit } },
      )
    ).data.data;
  },

  /** Confirms payment of a pay-on-delivery order (creates its POS sale), or retries a failed sale. */
  async markOrderPaid(storefrontId: number, orderId: number) {
    return (await apiClient.post<Envelope<MerchantOrder>>(`/storefronts/${storefrontId}/orders/${orderId}/mark-paid`, {})).data.data;
  },

  async listRefunds(storefrontId: number, orderId: number) {
    return (await apiClient.get<Envelope<OrderRefund[]>>(`/storefronts/${storefrontId}/orders/${orderId}/refunds`)).data.data;
  },

  /** Refunds money (card: through Stripe; pay on delivery: cash you give back), optionally returning items to stock. */
  async refundOrder(
    storefrontId: number,
    orderId: number,
    input: { amount: number; reason?: string; items?: { productId: number; variantId: number | null; quantity: number }[]; restock?: boolean },
  ) {
    return (
      await apiClient.post<Envelope<{ order: MerchantOrder; refund: OrderRefund }>>(`/storefronts/${storefrontId}/orders/${orderId}/refunds`, input)
    ).data.data;
  },

  async setOrderStatus(storefrontId: number, orderId: number, status: OrderStatus) {
    return (await apiClient.patch<Envelope<MerchantOrder>>(`/storefronts/${storefrontId}/orders/${orderId}`, { status })).data.data;
  },
};

/**
 * HTTP status of a failed request. lib/apiClient re-wraps axios errors into plain
 * Errors (`is404`, `originalError`, `status`), so check those as well as raw axios errors.
 */
export function httpStatus(error: unknown): number | undefined {
  if (isAxiosError(error)) return error.response?.status;
  if (error && typeof error === "object") {
    const e = error as { status?: unknown; originalError?: unknown };
    if (typeof e.status === "number") return e.status;
    if (isAxiosError(e.originalError)) return e.originalError.response?.status;
  }
  return undefined;
}

/** Pulls a readable message out of an axios error from the backend. */
export function apiErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (isAxiosError<{ error?: string }>(error)) return error.response?.data?.error || error.message || fallback;
  return error instanceof Error ? error.message || fallback : fallback;
}
