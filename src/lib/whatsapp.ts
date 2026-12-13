/**
 * wa.me needs the full international number with no "+", spaces or leading zero.
 * Admins usually type the local BD form (01686586914), which wa.me rejects, so
 * normalise it to 8801686586914 here instead of trusting what was saved.
 */
export function whatsappNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("880")) return digits;
  if (digits.startsWith("01") && digits.length === 11) return `88${digits}`;
  if (digits.startsWith("1") && digits.length === 10) return `880${digits}`;
  return digits;
}

export function whatsappUrl(raw: string, message?: string): string {
  const base = `https://wa.me/${whatsappNumber(raw)}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/**
 * Pre-filled first message for the site's general WhatsApp buttons, so the
 * shop can tell a chat came from the website (Meta's click-to-WhatsApp ads
 * open with "Hello! Can I get more info on this?" instead). `page` says where
 * the customer was: a product link, or a page name such as "Contact page".
 */
export function websiteWhatsappMessage(page?: string | null): string {
  return `Assalamu alaikum, ami barakahly.com theke message korchi.${page ? `\n${page}` : ""}`;
}
