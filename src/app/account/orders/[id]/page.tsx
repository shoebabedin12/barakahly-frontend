"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FormMessage, LoadFailed, Loading, OrderStatus, PageTitle, Panel, orderDate, paymentNote, primaryButton, taka, textLink } from "@/components/account";
import { useCart } from "@/components/CartProvider";
import { OrderProgress } from "@/components/OrderProgress";
import { ApiError } from "@/lib/api";
import { addToCart } from "@/lib/cart";
import { getOrder } from "@/lib/queries";
import type { Order } from "@/lib/types";

export default function AccountOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { refreshCart, openCart } = useCart();

  const [order, setOrder] = useState<Order | null>(null);
  const [problem, setProblem] = useState<"missing" | "failed" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [reordering, setReordering] = useState(false);
  const [reorderError, setReorderError] = useState<string | null>(null);

  useEffect(() => {
    getOrder(id)
      .then(setOrder)
      .catch((err) => setProblem(err instanceof ApiError && [403, 404].includes(err.status) ? "missing" : "failed"));
  }, [id, attempt]);

  async function buyAgain(items: Order["items"]) {
    setReordering(true);
    setReorderError(null);
    const unavailable: string[] = [];
    let added = 0;
    for (const item of items) {
      try {
        if (!item.product_id) throw new Error("Product removed");
        await addToCart(item.product_id, item.product_variant_id, item.quantity);
        added++;
      } catch {
        unavailable.push(item.product_name);
      }
    }
    await refreshCart();
    setReordering(false);
    if (unavailable.length) setReorderError(`Not available right now: ${unavailable.join(", ")}.`);
    if (added) openCart();
  }

  const back = (
    <Link href="/account/orders" className={textLink}>
      All orders
    </Link>
  );

  if (problem === "missing") {
    return (
      <Panel>
        <p className="text-dark/70">This order is not in your account.</p>
        <p className="mt-3">{back}</p>
      </Panel>
    );
  }
  if (problem) {
    return (
      <Panel>
        <LoadFailed
          what="this order"
          onRetry={() => {
            setProblem(null);
            setAttempt((n) => n + 1);
          }}
        />
      </Panel>
    );
  }
  if (!order) {
    return (
      <Panel>
        <Loading what="this order" />
      </Panel>
    );
  }

  const cancelled = order.order_status === "cancelled";

  return (
    <>
      <div>
        <p className="mb-2">{back}</p>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <PageTitle note={`Placed ${orderDate(order.created_at)}`}>{order.order_number}</PageTitle>
          <OrderStatus status={order.order_status} />
        </div>
      </div>

      {!cancelled && (
        <Panel>
          <OrderProgress status={order.order_status} />
          {order.courier && (
            <p className="mt-6 text-dark/70">
              Sent with <span className="font-semibold text-dark">{order.courier.name}</span>
              {order.courier.tracking_code && `, tracking number ${order.courier.tracking_code}`}.{" "}
              {order.courier.tracking_url && (
                <a href={order.courier.tracking_url} target="_blank" rel="noopener" className={textLink}>
                  Track parcel
                </a>
              )}
            </p>
          )}
        </Panel>
      )}

      <Panel title="Items">
        <ul className="divide-y divide-black/10 dark:divide-white/10">
          {order.items.map((item) => (
            <li key={item.id} className="flex gap-4 py-4 first:pt-0">
              <div className="relative h-18 w-18 shrink-0 overflow-hidden rounded-xl bg-black/5 dark:bg-white/5">
                {item.image && <Image src={item.image} alt="" fill sizes="72px" className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-snug text-dark">{item.product_name}</p>
                <p className="mt-1 text-sm text-dark/70">
                  {[item.variant_color, item.variant_size, `${item.quantity} × ${taka(item.price)}`].filter(Boolean).join(", ")}
                </p>
              </div>
              <p className="shrink-0 font-bold text-dark">{taka(item.subtotal)}</p>
            </li>
          ))}
        </ul>

        <dl className="space-y-2 border-t border-black/10 pt-4 text-dark dark:border-white/10">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{taka(order.subtotal)}</dd>
          </div>
          {order.discount_amount > 0 && (
            <div className="flex justify-between font-medium text-success">
              <dt>Discount</dt>
              <dd>-{taka(order.discount_amount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt>Delivery</dt>
            <dd>{taka(order.shipping_charge)}</dd>
          </div>
          <div className="flex items-baseline justify-between pt-1 font-bold">
            <dt>Total</dt>
            <dd className="text-2xl font-extrabold text-primary">{taka(order.total_amount)}</dd>
          </div>
        </dl>

        <div className="mt-6 space-y-3">
          <button type="button" onClick={() => buyAgain(order.items)} disabled={reordering} className={`w-full sm:w-auto ${primaryButton}`}>
            {reordering ? "Adding to cart..." : "Buy again"}
          </button>
          {reorderError && <FormMessage tone="danger">{reorderError}</FormMessage>}
        </div>
      </Panel>

      <div className="grid gap-6 sm:grid-cols-2">
        <Panel title="Delivery address">
          <p className="whitespace-pre-line text-dark/80">{order.shipping_address}</p>
        </Panel>
        <Panel title="Payment">
          <p className="font-semibold text-dark">{order.payment_method}</p>
          <p className="text-dark/70">{paymentNote(order)}</p>
        </Panel>
      </div>

      <p className="px-1 text-dark/70">
        Something wrong with this order?{" "}
        <Link href="/contact" className={textLink}>
          Contact us
        </Link>{" "}
        and mention {order.order_number}.
      </p>
    </>
  );
}
