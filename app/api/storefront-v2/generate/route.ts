/**
 * POST /api/storefront-v2/generate  { storefrontId, brief }
 *
 * AI store generator v2. Checks that the caller owns the storefront (by asking
 * the backend with the caller's token), loads their categories and products,
 * and asks Claude for theme tokens + page JSON in a schema derived from the
 * builder's component registry. Returns the checked pages; the browser shows
 * a preview and saves them as drafts, so nothing goes live from here.
 *
 * Billing: each design costs AI credits (the backend's /storefront-ai routes).
 * The route charges before calling the model and refunds if generation fails.
 * Charge and refund need STOREFRONT_INTERNAL_KEY; without it, production refuses
 * to generate and development generates for free.
 */

import { randomUUID } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";
import { API_BASE_URL } from "@/constants/api";
import { GenerationError, generateStore, parseBrief, type CompleteFn } from "@/builder/ai/generator";
import type { TemplateContext } from "@/builder/templates/types";
import type { AdminCategory, AdminProduct, StorefrontSummary } from "@/builder/types";

export const maxDuration = 300;

const MODEL = process.env.STOREFRONT_AI_MODEL || "claude-opus-5-5";
const LIMIT_PER_HOUR = Number(process.env.STOREFRONT_AI_LIMIT_PER_HOUR) || 10;

// Per-storefront fixed window, in memory (per server instance). A guard against runaway use, not billing.
const recent = new Map<number, number[]>();
function allow(storefrontId: number): boolean {
  const now = Date.now();
  const list = (recent.get(storefrontId) ?? []).filter(t => now - t < 3_600_000);
  if (list.length >= LIMIT_PER_HOUR) {
    recent.set(storefrontId, list);
    return false;
  }
  recent.set(storefrontId, [...list, now]);
  return true;
}

async function backend<T>(path: string, authorization: string): Promise<{ status: number; data: T | null }> {
  const res = await fetch(`${API_BASE_URL}${path}`, { headers: { authorization }, cache: "no-store" });
  if (!res.ok) return { status: res.status, data: null };
  return { status: res.status, data: ((await res.json()) as { data: T }).data };
}

const INTERNAL_KEY = process.env.STOREFRONT_INTERNAL_KEY || "";
const BILLING = Boolean(INTERNAL_KEY);

/** Charges or refunds the credits of one generation through the backend (server-to-server). */
async function credits<T>(path: "charge" | "refund", authorization: string, body: object): Promise<{ status: number; data: T | null; error: string | null }> {
  try {
    const res = await fetch(`${API_BASE_URL}/storefront-ai/${path}`, {
      method: "POST",
      headers: { authorization, "content-type": "application/json", "x-storefront-internal-key": INTERNAL_KEY },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => null)) as { data?: T; error?: string } | null;
    return { status: res.status, data: json?.data ?? null, error: json?.error ?? null };
  } catch (error) {
    console.error(`storefront AI credits ${path} failed`, error);
    return { status: 502, data: null, error: null };
  }
}

let client: Anthropic | null = null;

/** One structured-output request, streamed so the large `max_tokens` doesn't hit HTTP timeouts. */
const complete: CompleteFn = async ({ system, messages, schema }) => {
  client ??= new Anthropic();
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 32000,
    // On a policy decline the API re-runs the request on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: { type: "json_schema", schema } },
    system,
    messages,
  });
  const message = await stream.finalMessage();
  const text = message.content.map(block => (block.type === "text" ? block.text : "")).join("");
  return { stopReason: message.stop_reason, text };
};

export async function POST(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    return NextResponse.json({ error: "AI design is not configured on this server" }, { status: 503 });
  }
  if (!BILLING && process.env.NODE_ENV === "production") {
    console.error("storefront AI: STOREFRONT_INTERNAL_KEY is not set, so AI credits can't be charged");
    return NextResponse.json({ error: "AI design is not configured on this server" }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as { storefrontId?: unknown; brief?: unknown } | null;
  const storefrontId = Number(body?.storefrontId);
  if (!Number.isInteger(storefrontId) || storefrontId <= 0) return NextResponse.json({ error: "storefrontId is required" }, { status: 400 });
  const brief = parseBrief(body?.brief);
  if (typeof brief === "string") return NextResponse.json({ error: brief }, { status: 400 });

  const mine = await backend<StorefrontSummary[]>("/storefronts", authorization);
  if (mine.status === 401 || mine.status === 403) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  if (!mine.data) return NextResponse.json({ error: "Could not verify storefront" }, { status: 502 });
  const storefront = mine.data.find(s => s.id === storefrontId);
  if (!storefront) return NextResponse.json({ error: "Storefront not found" }, { status: 404 });

  if (!allow(storefrontId)) {
    return NextResponse.json({ error: `You can generate up to ${LIMIT_PER_HOUR} designs an hour. Please try again later.` }, { status: 429 });
  }

  const [categories, products] = await Promise.all([
    backend<AdminCategory[]>(`/storefronts/${storefrontId}/catalog/categories`, authorization),
    backend<{ products: AdminProduct[] }>(`/storefronts/${storefrontId}/catalog/products?status=active`, authorization),
  ]);
  const ctx: TemplateContext = {
    storeName: storefront.name,
    categories: (categories.data ?? []).map(c => ({ slug: c.slug, name: c.name, image: c.image, productCount: c.productCount })),
    productImages: (products.data?.products ?? []).map(p => p.image).filter((url): url is string => Boolean(url)).slice(0, 12),
  };

  const generationId = randomUUID();
  let charge: unknown = null;
  if (BILLING) {
    const charged = await credits("charge", authorization, { action: "site", generationId });
    if (charged.status === 402 || charged.status === 403) return NextResponse.json({ error: charged.error || "Not enough AI credits", code: "AI_CREDITS" }, { status: charged.status });
    if (charged.status !== 200) return NextResponse.json({ error: "Could not check your AI credits. Please try again." }, { status: 502 });
    charge = charged.data;
  }
  let done = false;

  try {
    const { built, attempts } = await generateStore({ complete, brief, ctx });
    done = true;
    return NextResponse.json({ data: { ...built, attempts }, credits: charge });
  } catch (error) {
    if (error instanceof GenerationError) return NextResponse.json({ error: error.message }, { status: 422 });
    if (error instanceof Anthropic.RateLimitError) return NextResponse.json({ error: "The AI service is busy. Please try again in a minute." }, { status: 503 });
    if (error instanceof Anthropic.APIError) {
      console.error("storefront AI generation failed", error.status, error.message);
      return NextResponse.json({ error: "The AI service could not design your store right now." }, { status: 502 });
    }
    throw error;
  } finally {
    // A failed design costs nothing.
    if (BILLING && !done) await credits("refund", authorization, { generationId, reason: "generation failed" });
  }
}
