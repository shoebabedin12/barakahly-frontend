import type { SeoCatalog } from "./types";

/** Public site origin, no trailing slash. Laravel hard-coded https://barakahly.com. */
export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "https://barakahly.com").replace(/\/+$/, "");

/**
 * The catalog endpoint only exists on the Node API (barakahly-api). While
 * the rest of the storefront still talks to Laravel, NODE_API_URL points
 * at it separately; once Laravel is gone it can be dropped and the normal
 * API URL used.
 */
const CATALOG_API_URL = (
  process.env.NODE_API_URL ??
  process.env.INTERNAL_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://127.0.0.1:4000"
).replace(/\/+$/, "");

export async function getSeoCatalog(): Promise<SeoCatalog> {
  const response = await fetch(`${CATALOG_API_URL}/api/v1/seo/catalog`, {
    headers: { Accept: "application/json" },
    next: { revalidate: 3600 },
  });

  if (!response.ok) {
    throw new Error(`Catalog request failed: ${response.status}`);
  }

  return response.json();
}

/** HTML description -> plain text (Laravel: trim(strip_tags(...))). */
export function stripHtml(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 3).trimEnd()}...` : text;
}

/** JSON-LD payload, escaped per the Next.js JSON-LD guide (no `</script>` breakout). */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
