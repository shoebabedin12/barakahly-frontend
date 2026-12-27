/**
 * Where to go after signing in. Only pages of this site: the value comes from
 * the URL. Browsers drop tabs and newlines and read "\" as "/", so any of those
 * could turn a path into another site's address.
 */
export function safeRedirect(value: string | null, fallback = "/account"): string {
  return value && /^\/(?!\/)[^\\\x00-\x1f\x7f]*$/.test(value) ? value : fallback;
}
