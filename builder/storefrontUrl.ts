import type { StorefrontSummary } from "./types";

/** Public address of a page on the merchant's live store (custom domain, local subdomain, or hosted subdomain). */
export function storefrontUrl(storefront: Pick<StorefrontSummary, "handle" | "customDomain">, path: string) {
  if (storefront.customDomain) return `https://${storefront.customDomain}${path}`;
  if (typeof window !== "undefined" && window.location.hostname === "localhost") {
    return `http://${storefront.handle}.localhost:${window.location.port || 3000}${path}`;
  }
  const domain = process.env.NEXT_PUBLIC_STOREFRONT_DOMAIN || process.env.NEXT_PUBLIC_MAIN_DOMAIN || "dfoldlab.co.uk";
  return `https://${storefront.handle}.${domain}${path}`;
}
