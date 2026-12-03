"use client";

/**
 * Storefront conversion tracking - the Next.js replacement for the Laravel
 * Blade layout's inline fbq() calls + MetaConversionsApiService.
 *
 * Every e-commerce event goes out three ways, sharing one event ID:
 *  - Facebook Pixel (browser)          fbq('track', ..., { eventID })
 *  - Meta Conversions API (server)     POST /api/meta-events  -> Meta dedupes on event_id
 *  - GA4 via GTM dataLayer             view_item / add_to_cart / begin_checkout / purchase
 *    (GA4 recommended e-commerce schema, so a GA4 tag in GTM picks them up
 *    with "Send ecommerce data" and Google Ads / Merchant Center can count
 *    conversions from it.)
 *
 * All functions are no-ops when the matching script isn't loaded, exactly
 * like the Blade `if (typeof fbq === 'function')` guards.
 */

type Fbq = (...args: unknown[]) => void;

declare global {
  interface Window {
    fbq?: Fbq;
    dataLayer?: Record<string, unknown>[];
  }
}

export interface TrackItem {
  id: number | string;
  name: string;
  price: number;
  quantity: number;
  category?: string | null;
  brand?: string | null;
  variant?: string | null;
}

export interface TrackUser {
  email?: string | null;
  phone?: string | null;
}

const CURRENCY = "BDT";

function newEventId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function itemsValue(items: TrackItem[]): number {
  return round2(items.reduce((sum, item) => sum + item.price * item.quantity, 0));
}

function pushDataLayer(event: string, ecommerce: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  // Clear the previous ecommerce object first (Google's recommendation) so
  // fields from one event don't leak into the next.
  window.dataLayer.push({ ecommerce: null });
  window.dataLayer.push({ event, ecommerce });
}

function ga4Items(items: TrackItem[]) {
  return items.map((item) => ({
    item_id: String(item.id),
    item_name: item.name,
    price: round2(item.price),
    quantity: item.quantity,
    ...(item.category ? { item_category: item.category } : {}),
    ...(item.brand ? { item_brand: item.brand } : {}),
    ...(item.variant ? { item_variant: item.variant } : {}),
  }));
}

function sendPixel(eventName: string, data: Record<string, unknown>, eventId: string) {
  if (typeof window !== "undefined" && typeof window.fbq === "function") {
    window.fbq("track", eventName, data, { eventID: eventId });
  }
}

function sendConversionsApi(
  eventName: string,
  eventId: string,
  customData: Record<string, unknown>,
  user?: TrackUser | null
) {
  if (typeof window === "undefined") return;

  const body = JSON.stringify({
    event_name: eventName,
    event_id: eventId,
    event_source_url: window.location.href,
    custom_data: customData,
    user: user ? { email: user.email ?? null, phone: user.phone ?? null } : null,
  });

  // keepalive so a navigation right after (add to cart -> checkout) doesn't cancel it.
  fetch("/api/meta-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {
    // Tracking must never break the shopping flow.
  });
}

function track(
  metaEvent: string,
  ga4Event: string,
  items: TrackItem[],
  options: { eventId?: string; value?: number; user?: TrackUser | null; extraMeta?: Record<string, unknown>; extraGa4?: Record<string, unknown> } = {}
) {
  const eventId = options.eventId ?? newEventId();
  const value = options.value ?? itemsValue(items);

  const metaData = {
    content_ids: items.map((item) => String(item.id)),
    content_type: "product",
    value,
    currency: CURRENCY,
    ...options.extraMeta,
  };

  sendPixel(metaEvent, metaData, eventId);
  sendConversionsApi(metaEvent, eventId, metaData, options.user);

  pushDataLayer(ga4Event, {
    currency: CURRENCY,
    value,
    items: ga4Items(items),
    ...options.extraGa4,
  });
}

/** Product page view (Laravel: ViewContent on products.show). */
export function trackViewItem(item: TrackItem, user?: TrackUser | null) {
  track("ViewContent", "view_item", [item], {
    user,
    extraMeta: { content_name: item.name },
  });
}

/** Item added to cart (Laravel: AddToCart after CartController@store). */
export function trackAddToCart(item: TrackItem, user?: TrackUser | null) {
  track("AddToCart", "add_to_cart", [item], {
    user,
    extraMeta: { content_name: item.name },
  });
}

/** Checkout page opened with a non-empty cart (Laravel: InitiateCheckout). */
export function trackBeginCheckout(items: TrackItem[], user?: TrackUser | null) {
  track("InitiateCheckout", "begin_checkout", items, {
    user,
    extraMeta: { num_items: items.reduce((sum, item) => sum + item.quantity, 0) },
  });
}

/**
 * Order placed (Laravel: Purchase on order.success). Fires once per order
 * per browser - same `fb_purchase_<order_number>` localStorage guard as the
 * Blade view, and the same deterministic event ID (`purchase_<order_number>`)
 * so Meta dedupes the Pixel + CAPI copies and any accidental repeat.
 */
export function trackPurchase(
  order: {
    order_number: string;
    total_amount: number;
    shipping_charge?: number;
    discount_amount?: number;
  },
  items: TrackItem[],
  user?: TrackUser | null
) {
  if (typeof window === "undefined") return;

  const guardKey = `fb_purchase_${order.order_number}`;
  try {
    if (localStorage.getItem(guardKey)) return;
    localStorage.setItem(guardKey, "1");
  } catch {
    // Private mode etc. - still send; event_id dedupe covers repeats.
  }

  track("Purchase", "purchase", items, {
    eventId: `purchase_${order.order_number}`,
    value: round2(order.total_amount),
    user,
    extraMeta: { num_items: items.reduce((sum, item) => sum + item.quantity, 0) },
    extraGa4: {
      transaction_id: order.order_number,
      ...(order.shipping_charge ? { shipping: round2(order.shipping_charge) } : {}),
    },
  });
}

const purchaseUserKey = (orderId: number | string) => `purchase_user_${orderId}`;

/** Checkout -> order-success hand-off of the buyer's email/phone (sessionStorage, this tab only). */
export function rememberPurchaseUser(orderId: number | string, user: TrackUser) {
  try {
    sessionStorage.setItem(purchaseUserKey(orderId), JSON.stringify({ email: user.email || null, phone: user.phone || null }));
  } catch {
    // storage unavailable - Purchase still fires, just without user matching
  }
}

/** Reads and clears what rememberPurchaseUser stored. */
export function takePurchaseUser(orderId: number | string): TrackUser | null {
  try {
    const raw = sessionStorage.getItem(purchaseUserKey(orderId));
    if (!raw) return null;
    sessionStorage.removeItem(purchaseUserKey(orderId));
    return JSON.parse(raw) as TrackUser;
  } catch {
    return null;
  }
}

/** Pixel PageView on client-side navigations (the base snippet only fires the first one). */
export function trackPageView() {
  if (typeof window !== "undefined" && typeof window.fbq === "function") {
    window.fbq("track", "PageView");
  }
}
