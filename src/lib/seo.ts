/** Public site origin for share links and structured data. Always the live domain, so a build made on a dev machine never leaks localhost. */
export const SITE_URL = (process.env.SITE_URL ?? "https://barakahly.com").replace(/\/+$/, "");

/**
 * Share image. Uploads are mostly WebP, which some link-preview crawlers can't
 * read; the image optimizer hands those crawlers a JPEG instead.
 */
export function shareImage(src: string): string {
  return `${SITE_URL}/_next/image?url=${encodeURIComponent(src)}&w=1200&q=75`;
}

/** HTML description -> plain text. */
export function stripHtml(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 3).trimEnd()}...` : text;
}

/** JSON-LD payload, escaped so product text can't close the script tag. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
