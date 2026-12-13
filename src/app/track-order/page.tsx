"use client";

import Image from "next/image";
import { useState } from "react";
import { ApiError } from "@/lib/api";
import { trackOrder, type TrackedOrder } from "@/lib/site";
import { FloatingInput } from "@/components/FloatingField";
import { IconCheckCircle, IconXMark } from "@/components/icons";

const STEPS = ["pending", "processing", "shipped", "delivered"] as const;
const STEP_LABELS: Record<string, string> = {
  pending: "Order placed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      setOrder(await trackOrder(orderNumber.trim(), phone.trim()));
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 429
          ? "Too many attempts. Please wait a minute and try again."
          : err instanceof ApiError
            ? err.message
            : "Could not look up your order right now."
      );
    } finally {
      setLoading(false);
    }
  }

  const cancelled = order?.order_status === "cancelled";
  const currentStep = order ? STEPS.indexOf(order.order_status as (typeof STEPS)[number]) : -1;
  const reachedAt = (status: string) =>
    order?.status_history.filter((h) => h.status === status).at(-1)?.created_at ??
    (status === "pending" ? order?.created_at : undefined);

  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="mb-2 text-3xl font-bold text-dark">Track Your Order</h1>
      <p className="mb-8 text-dark/60">
        Enter the order number from your confirmation (e.g. ORD-1755000000) and the phone number you ordered with.
      </p>

      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto]">
        <FloatingInput
          label="Order number"
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          required
        />
        <FloatingInput
          label="Phone number"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-background transition hover:opacity-90 disabled:opacity-50"
        >
          {loading ? "Checking..." : "Track"}
        </button>
      </form>

      {error && <p className="mt-4 text-sm text-danger">{error}</p>}

      {order && (
        <div className="mt-10 rounded-2xl border border-black/10 p-6 dark:border-white/10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-dark">{order.order_number}</h2>
            <p className="text-sm text-dark/60">Placed {formatDate(order.created_at)}</p>
          </div>

          {cancelled ? (
            <p className="mt-6 flex items-center gap-2 font-semibold text-danger">
              <IconXMark className="h-5 w-5" /> This order was cancelled.
            </p>
          ) : (
            <ol className="mt-8 grid grid-cols-4 gap-2">
              {STEPS.map((step, index) => {
                const done = index <= currentStep;
                const at = done ? reachedAt(step) : undefined;
                return (
                  <li key={step} className="flex flex-col items-center text-center">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full ${
                        done ? "bg-primary text-background" : "bg-black/10 text-dark/40 dark:bg-white/10"
                      }`}
                    >
                      {done ? <IconCheckCircle className="h-5 w-5" /> : index + 1}
                    </span>
                    <span className={`mt-2 text-xs font-semibold sm:text-sm ${done ? "text-dark" : "text-dark/40"}`}>
                      {STEP_LABELS[step]}
                    </span>
                    {at && <span className="mt-0.5 text-[11px] text-dark/50">{formatDate(at)}</span>}
                  </li>
                );
              })}
            </ol>
          )}

          {order.courier && !cancelled && (
            <p className="mt-6 rounded-xl bg-primary/5 px-4 py-3 text-sm text-dark">
              Sent with <strong>{order.courier.name}</strong>
              {order.courier.tracking_code && <> (tracking {order.courier.tracking_code})</>}.{" "}
              {order.courier.tracking_url && (
                <a
                  href={order.courier.tracking_url}
                  target="_blank"
                  rel="noopener"
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  Follow your parcel
                </a>
              )}
            </p>
          )}

          {order.items && order.items.length > 0 && (
            <ul className="mt-8 divide-y divide-black/10 border-t border-black/10 dark:divide-white/10 dark:border-white/10">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 py-3">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-black/5 dark:bg-white/5">
                    {item.image && <Image src={item.image} alt="" fill sizes="56px" className="object-contain" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium text-dark">{item.product_name}</p>
                    <p className="text-xs text-dark/50">
                      {[item.variant_color, item.variant_size].filter(Boolean).join(", ")}
                      {(item.variant_color || item.variant_size) && " · "}Qty {item.quantity}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-dark">{item.subtotal.toFixed(0)} &#2547;</p>
                </li>
              ))}
            </ul>
          )}

          <dl className="mt-4 space-y-1 border-t border-black/10 pt-4 text-sm dark:border-white/10">
            <div className="flex justify-between text-dark/70">
              <dt>Delivery charge</dt>
              <dd>{order.shipping_charge.toFixed(0)} &#2547;</dd>
            </div>
            {order.discount_amount > 0 && (
              <div className="flex justify-between text-dark/70">
                <dt>Discount</dt>
                <dd>-{order.discount_amount.toFixed(0)} &#2547;</dd>
              </div>
            )}
            <div className="flex justify-between font-semibold text-dark">
              <dt>Total</dt>
              <dd>{order.total_amount.toFixed(0)} &#2547;</dd>
            </div>
            <div className="flex justify-between text-dark/70">
              <dt>Payment</dt>
              <dd className="capitalize">
                {order.payment_method} · {order.payment_status}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
}
