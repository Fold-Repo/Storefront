/** Allows relative paths, anchors and http(s)/mailto/tel links; anything else becomes "#". */
export function safeHref(href: string | undefined | null): string {
  const value = String(href ?? "").trim();
  if (!value) return "#";
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  if (value.startsWith("#")) return value;
  try {
    const url = new URL(value);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol) ? url.toString() : "#";
  } catch {
    return "#";
  }
}
