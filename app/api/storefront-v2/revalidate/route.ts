/**
 * POST /api/storefront-v2/revalidate  { storefrontId: number, domains?: string[] }
 *
 * Called by the builder right after Publish so the live store shows the new
 * version immediately instead of after the cache window. Ownership is checked
 * by asking the backend for the caller's storefronts with the caller's token.
 */

import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { API_BASE_URL } from "@/constants/api";
import { storefrontCacheTag } from "@/builder/catalogApi";
import type { StorefrontSummary } from "@/builder/types";

export async function POST(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { storefrontId?: unknown; domains?: unknown } | null;
  const storefrontId = Number(body?.storefrontId);
  if (!Number.isInteger(storefrontId) || storefrontId <= 0) {
    return NextResponse.json({ error: "storefrontId is required" }, { status: 400 });
  }

  const res = await fetch(`${API_BASE_URL}/storefronts`, {
    headers: { authorization },
    cache: "no-store",
  });
  if (res.status === 401 || res.status === 403) {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }
  if (!res.ok) {
    return NextResponse.json({ error: "Could not verify storefront" }, { status: 502 });
  }

  const { data } = (await res.json()) as { data: StorefrontSummary[] };
  const storefront = data.find(s => s.id === storefrontId);
  if (!storefront) {
    return NextResponse.json({ error: "Storefront not found" }, { status: 404 });
  }

  // A domain just removed (or just verified) is no longer (or not yet) the store's live domain, but its
  // cached responses must go too. Dropping a cache entry is harmless, so a hostname is all we check.
  const domains = (Array.isArray(body?.domains) ? body.domains : [])
    .filter((d): d is string => typeof d === "string" && /^[a-z0-9.-]{4,253}$/i.test(d))
    .slice(0, 2);
  const tags = [storefront.handle, storefront.customDomain, ...domains]
    .filter((key): key is string => Boolean(key))
    .map(storefrontCacheTag);
  // expire: 0 = drop now, so the next shopper request fetches the new version.
  tags.forEach(tag => revalidateTag(tag, { expire: 0 }));

  return NextResponse.json({ revalidated: tags });
}
