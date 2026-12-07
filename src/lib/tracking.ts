"use client";

import type { CartResponse, Order, ProductDetail } from "./types";

type Fbq = (
  command: "track",
  event: string,
  params?: Record<string, unknown>,
  options?: { eventID: string },
) => void;

type PixelWindow = { fbq?: Fbq; __fbqPending?: Parameters<Fbq>[] };

const USER_KEY = "bk_pixel_user";

/**
 * Remember who is shopping (logged-in customer, or the checkout form) for
 * the Conversions API copy of each event. Kept in sessionStorage only; the
 * relay hashes it before anything leaves our server.
 */
export function setPixelUser(user: { email?: string | null; phone?: string | null }) {
  try {
    const current = JSON.parse(sessionStorage.getItem(USER_KEY) ?? "{}") as Record<string, string>;
    const next = { ...current };
    if (user.email) next.email = user.email;
    if (user.phone) next.phone = user.phone;
    sessionStorage.setItem(USER_KEY, JSON.stringify(next));
  } catch {
    // storage blocked - the event still goes, just without user data
  }
}

function pixelUser(): { email?: string; phone?: string } {
  try {
    return JSON.parse(sessionStorage.getItem(USER_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function newEventId(event: string) {
  const random = Math.random().toString(36).slice(2, 10);
  return `${event}_${Date.now()}_${random}`;
}

/**
 * Sends a Facebook Pixel standard event, plus a server copy through
 * /api/meta-events (Conversions API) with the same event id, so Meta counts
 * it once but still gets it when an ad blocker stops the Pixel.
 *
 * The Pixel snippet loads afterInteractive, i.e. after hydration, so effects
 * on a directly opened page (ViewContent on a product page from an ad) run
 * before fbq exists. Those events wait in window.__fbqPending; the snippet in
 * TrackingScripts sends them right after init + PageView. If no Pixel is
 * configured the queue is simply never read.
 */
function track(event: string, params: Record<string, unknown>, eventId = newEventId(event)) {
  const customData = { currency: "BDT", content_type: "product", ...params };
  const w = window as unknown as PixelWindow;
  const args: Parameters<Fbq> = ["track", event, customData, { eventID: eventId }];
  if (typeof w.fbq === "function") w.fbq(...args);
  else (w.__fbqPending ??= []).push(args);

  try {
    void fetch("/api/meta-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_name: event,
        event_id: eventId,
        event_source_url: window.location.href,
        custom_data: customData,
        user: pixelUser(),
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // never let tracking break the page
  }
}

/**
 * Catalog id of a cart/order line, matching g:id in /product-feed.xml:
 * "<productId>-v<variantId>" for a color/size variant, else the product id.
 */
function catalogId(productId: number, variantId: number | null | undefined) {
  return variantId ? `${productId}-v${variantId}` : String(productId);
}

export function trackViewContent(product: ProductDetail) {
  // No variant is chosen yet on the product page, so a product with variants
  // is reported as its group (the feed's g:item_group_id = product id).
  const grouped = product.variants.length > 0;
  track("ViewContent", {
    content_type: grouped ? "product_group" : "product",
    content_ids: [String(product.id)],
    content_name: product.name,
    value: product.discount_price ?? product.price,
  });
}

/** AddToCart for the line that was just added, read back from the updated cart. */
export function trackAddToCart(cart: CartResponse, productId: number, variantId: number | null | undefined, quantity: number) {
  const line = cart.items.find(
    (item) => item.product_id === productId && (item.product_variant_id ?? null) === (variantId ?? null),
  );
  if (!line) return;
  track("AddToCart", {
    content_ids: [catalogId(productId, variantId)],
    content_name: line.name,
    value: line.unit_price * quantity,
  });
}

export function trackInitiateCheckout(cart: CartResponse) {
  if (!cart.items.length) return;
  track("InitiateCheckout", {
    content_ids: cart.items.map((item) => catalogId(item.product_id, item.product_variant_id)),
    value: cart.subtotal,
    num_items: cart.count,
  });
}

/** Purchase, once per order on this browser (the confirmation page can be reloaded). */
export function trackPurchase(order: Order) {
  const key = `fb_purchase_${order.order_number}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
  } catch {
    // storage blocked - still report the purchase once for this page view
  }
  // A fixed id per order, so a second send (another tab, the server copy)
  // is deduplicated by Meta.
  track(
    "Purchase",
    {
      value: order.total_amount,
      content_ids: (order.items ?? [])
        .filter((item) => item.product_id)
        .map((item) => catalogId(item.product_id!, item.product_variant_id)),
    },
    `purchase_${order.order_number}`,
  );
}

export function trackPageView() {
  const fbq = (window as unknown as { fbq?: Fbq }).fbq;
  if (typeof fbq === "function") fbq("track", "PageView");
}
