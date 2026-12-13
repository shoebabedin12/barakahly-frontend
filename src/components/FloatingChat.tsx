"use client";

import { usePathname } from "next/navigation";
import type { Settings } from "@/lib/types";
import { websiteWhatsappMessage, whatsappUrl } from "@/lib/whatsapp";

/**
 * m.me link for the Facebook page URL saved in Admin -> Settings
 * (facebook.com/barakahly -> m.me/barakahly; profile.php?id=123 -> m.me/123).
 * Meta retired the website Chat Plugin, so a link to Messenger is the way in.
 */
export function messengerUrl(facebookUrl: string | null | undefined): string | null {
  if (!facebookUrl) return null;
  try {
    const url = new URL(facebookUrl);
    if (!/(^|\.)facebook\.com$|(^|\.)fb\.com$/i.test(url.hostname)) return null;
    const id = url.searchParams.get("id");
    if (url.pathname.startsWith("/profile.php") && id && /^\d+$/.test(id)) return `https://m.me/${id}`;
    const name = url.pathname.split("/").filter(Boolean)[0];
    if (!name || !/^[A-Za-z0-9.\-]+$/.test(name) || ["pages", "groups", "people", "share"].includes(name)) return null;
    return `https://m.me/${name}`;
  } catch {
    return null;
  }
}

function MessengerIcon() {
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.44 3.14 7.17.16.15.26.35.27.57l.05 1.78c.02.57.6.94 1.12.71l1.98-.87c.17-.08.36-.09.54-.04.91.25 1.87.38 2.9.38 5.64 0 10-4.13 10-9.7S17.64 2 12 2Zm6 7.46-2.94 4.66a1.5 1.5 0 0 1-2.17.4l-2.34-1.75a.6.6 0 0 0-.72 0l-3.16 2.4c-.42.32-.97-.18-.69-.63l2.94-4.66a1.5 1.5 0 0 1 2.17-.4l2.34 1.75a.6.6 0 0 0 .72 0l3.16-2.4c.42-.32.97.18.69.63Z" />
    </svg>
  );
}

function WhatsappIcon() {
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12.04 2c-5.5 0-9.96 4.46-9.96 9.96 0 1.76.46 3.4 1.26 4.83L2 22l5.36-1.31a9.9 9.9 0 0 0 4.68 1.19h.01c5.5 0 9.96-4.46 9.96-9.96S17.54 2 12.04 2Zm5.83 14.24c-.25.7-1.24 1.29-1.98 1.44-.53.11-1.22.2-3.55-.76-2.98-1.23-4.9-4.22-5.05-4.42-.15-.2-1.2-1.6-1.2-3.05s.76-2.17 1.03-2.46c.25-.28.55-.35.73-.35.19 0 .37 0 .53.01.17.01.4-.06.63.48.24.56.8 1.95.87 2.09.07.14.12.31.02.5-.1.19-.15.31-.29.48-.14.16-.3.36-.42.48-.14.15-.29.3-.13.6.17.3.75 1.25 1.62 2.02 1.11 1 2.05 1.31 2.34 1.46.29.15.46.13.63-.08.17-.2.72-.85.91-1.14.19-.29.38-.24.63-.14.26.1 1.63.77 1.9.91.28.14.46.21.53.33.07.13.07.71-.18 1.4Z" />
    </svg>
  );
}

/** Pages whose own buttons (add to cart, place order) sit where these would on phones. */
const BUSY_ON_PHONES = [/^\/products\/[^/]+/, /^\/cart/, /^\/checkout/];

/**
 * Floating Messenger + WhatsApp buttons (Laravel's floating WhatsApp button,
 * plus Messenger). On phones they sit above the bottom navigation bar, and
 * are left out on product, cart and checkout pages so they never cover the
 * buy buttons (product pages have their own WhatsApp order button).
 */
export function FloatingChat({ settings }: { settings: Settings | null }) {
  const pathname = usePathname();
  const hideOnPhones = BUSY_ON_PHONES.some((re) => re.test(pathname));
  const messenger = messengerUrl(settings?.facebook);
  // On a product page, send its link too, so the shop sees what they looked at.
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "https://barakahly.com").replace(/\/+$/, "");
  const page = /^\/products\/[^/]+/.test(pathname) ? `${appUrl}${pathname}` : null;
  const whatsapp = settings?.whatsapp ? whatsappUrl(settings.whatsapp, websiteWhatsappMessage(page)) : null;
  if (!messenger && !whatsapp) return null;

  const button =
    "flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2";

  return (
    <div
      className={`fixed right-4 bottom-20 z-30 flex-col gap-3 sm:right-6 sm:bottom-6 sm:flex print:hidden ${
        hideOnPhones ? "hidden" : "flex"
      }`}
    >
      {messenger && (
        <a
          href={messenger}
          target="_blank"
          rel="noopener"
          aria-label="Chat with us on Messenger"
          title="Messenger"
          className={`${button} bg-[#0866FF] focus-visible:ring-[#0866FF]`}
        >
          <MessengerIcon />
        </a>
      )}
      {whatsapp && (
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener"
          aria-label="Chat with us on WhatsApp"
          title="WhatsApp"
          className={`${button} bg-[#25D366] focus-visible:ring-[#25D366]`}
        >
          <WhatsappIcon />
        </a>
      )}
    </div>
  );
}
