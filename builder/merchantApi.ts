/**
 * Merchant (authenticated) builder API, used by the dashboard builder only.
 * Backend: /api/v1/storefronts/...
 */

import { isAxiosError } from "axios";
import apiClient from "@/lib/apiClient";
import type { BuilderPageRecord, PageDocument, StorefrontSummary, ThemeSettings } from "./types";

type Envelope<T> = { data: T };

export const merchantApi = {
  async listStorefronts() {
    return (await apiClient.get<Envelope<StorefrontSummary[]>>("/storefronts")).data.data;
  },

  async createStorefront(input: { handle: string; name?: string; currency?: string }) {
    return (await apiClient.post<Envelope<StorefrontSummary>>("/storefronts", input)).data.data;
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
