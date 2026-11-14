import type { Order } from "./types";
import { apiPost } from "./api";

export function subscribeNewsletter(email: string) {
  return apiPost<{ message: string }>("/api/v1/newsletter/subscribe", { email }, { anonymous: true });
}

export interface ContactPayload {
  name: string;
  email: string;
  phone?: string;
  message: string;
}

export function sendContactMessage(payload: ContactPayload) {
  return apiPost<{ message: string }>("/api/v1/contact", { ...payload }, { anonymous: true });
}

export interface TrackedOrder extends Omit<Order, "shipping_address"> {
  status_history: { status: string; created_at: string }[];
}

export function trackOrder(orderNumber: string, phone: string) {
  return apiPost<{ data: TrackedOrder }>(
    "/api/v1/orders/track",
    { order_number: orderNumber, phone },
    { anonymous: true }
  ).then((res) => res.data);
}
