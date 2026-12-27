"use client";

import { apiGet, apiPost } from "./api";
import { getGuestToken, setToken } from "./auth";
import type { Order } from "./types";

/** Whether this phone may order, and pay cash on delivery (Admin > Phone Blocklist). */
export function checkCheckoutPhone(phone: string) {
  return apiPost<{ can_order: boolean; cash_on_delivery: boolean; message: string | null }>(
    "/api/v1/checkout/phone-check",
    { phone },
    { anonymous: true }
  );
}

export interface PlaceOrderPayload {
  name: string;
  phone: string;
  /** Only signed-in customers have one on file; guests aren't asked. */
  email?: string;
  address: string;
  payment_method_id: number;
  shipping_zone_id: number;
  coupon_code?: string;
  transaction_id?: string;
  payment_date?: string;
}

export async function placeOrder(payload: PlaceOrderPayload) {
  const response = await apiPost<{ order: Order; token: string | null; payment_url?: string | null }>(
    "/api/v1/checkout",
    payload as unknown as Record<string, unknown>
  );

  if (response.token) {
    setToken(response.token);
  }

  rememberPlacedOrder(response.order);
  return { order: response.order, paymentUrl: response.payment_url ?? null };
}

export async function initSslcommerzPayment(orderId: number) {
  const { gateway_url } = await apiGet<{ gateway_url: string }>(
    `/api/v1/payment/sslcommerz/init/${orderId}`
  );
  window.location.href = gateway_url;
}

export function currentGuestToken() {
  return getGuestToken();
}

const placedOrderKey = (id: number | string) => `barakahly:placed-order:${id}`;

/**
 * Keeps the just-placed order for the confirmation page. A guest who orders
 * with the phone of an existing account isn't signed in to it (so they can't
 * fetch the order), but should still see their confirmation.
 */
function rememberPlacedOrder(order: Order) {
  try {
    sessionStorage.setItem(placedOrderKey(order.id), JSON.stringify(order));
  } catch {
    // storage unavailable - the page falls back to fetching the order
  }
}

export function getPlacedOrder(id: number | string): Order | null {
  try {
    const raw = sessionStorage.getItem(placedOrderKey(id));
    return raw ? (JSON.parse(raw) as Order) : null;
  } catch {
    return null;
  }
}
