"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Empty, LoadFailed, Loading, OrderRows, OrderStatus, PageTitle, Panel, orderDate, outlineButton, taka, textLink } from "@/components/account";
import { useAuth } from "@/components/AuthProvider";
import { OrderProgress } from "@/components/OrderProgress";
import { getOrder, getOrders } from "@/lib/queries";
import type { Order } from "@/lib/types";

export default function AccountOverviewPage() {
  const { customer } = useAuth();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [latestItems, setLatestItems] = useState<Order["items"]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    getOrders(1)
      .then((res) => {
        setOrders(res.data.slice(0, 4));
        const latest = res.data[0];
        // The list has no items; the photos are a bonus, so a failure is ignored.
        if (latest) {
          getOrder(latest.id)
            .then((order) => setLatestItems(order.items))
            .catch(() => {});
        }
      })
      .catch(() => setFailed(true));
  }, [attempt]);

  if (!customer) return null;

  const [latest, ...earlier] = orders ?? [];
  const facts = [
    { label: "Orders", value: customer.orders_count, href: "/account/orders" },
    { label: "Wishlist", value: customer.wishlist_count, href: "/account/wishlist" },
    { label: "Spent on delivered orders", value: taka(customer.total_spent) },
  ];

  return (
    <>
      <PageTitle>Hello, {customer.name.trim().split(/\s+/)[0]}</PageTitle>

      {failed ? (
        <Panel>
          <LoadFailed
            what="your orders"
            onRetry={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          />
        </Panel>
      ) : orders === null ? (
        <Panel>
          <Loading what="your orders" />
        </Panel>
      ) : !latest ? (
        <Panel>
          <Empty title="No orders yet" text="When you order something, you can follow the delivery here." href="/products" action="Start shopping" />
        </Panel>
      ) : (
        <Panel title="Your latest order" action={<OrderStatus status={latest.order_status} />}>
          <p className="text-dark/70">
            <span className="font-semibold text-dark">{latest.order_number}</span>, placed {orderDate(latest.created_at)}, {taka(latest.total_amount)}
          </p>

          {latestItems.length > 0 && (
            <ul className="mt-4 flex gap-2.5">
              {latestItems.slice(0, 4).map((item) => (
                <li key={item.id} className="relative h-16 w-16 overflow-hidden rounded-xl bg-black/5 dark:bg-white/5">
                  {item.image && <Image src={item.image} alt={item.product_name} fill sizes="64px" className="object-cover" />}
                </li>
              ))}
              {latestItems.length > 4 && (
                <li className="flex h-16 items-center px-1 text-sm font-semibold text-dark/70">+{latestItems.length - 4} more</li>
              )}
            </ul>
          )}

          {latest.order_status !== "cancelled" && (
            <div className="mt-6">
              <OrderProgress status={latest.order_status} />
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href={`/account/orders/${latest.id}`} className={outlineButton}>
              See order details
            </Link>
            {latest.courier?.tracking_url && latest.order_status === "shipped" && (
              <a href={latest.courier.tracking_url} target="_blank" rel="noopener" className={textLink}>
                Track parcel with {latest.courier.name}
              </a>
            )}
          </div>
        </Panel>
      )}

      {earlier.length > 0 && (
        <Panel
          title="Earlier orders"
          action={
            <Link href="/account/orders" className={textLink}>
              See all orders
            </Link>
          }
        >
          <OrderRows orders={earlier} />
        </Panel>
      )}

      <dl className="flex flex-wrap gap-x-10 gap-y-4 px-1">
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt className="text-sm text-dark/70">{fact.label}</dt>
            <dd className="text-xl font-extrabold text-dark">
              {fact.href ? (
                <Link href={fact.href} className="hover:text-primary hover:underline">
                  {fact.value}
                </Link>
              ) : (
                fact.value
              )}
            </dd>
          </div>
        ))}
      </dl>

      <Panel
        title="Delivery details"
        action={
          <Link href="/account/profile" className={textLink}>
            {customer.address ? "Change" : "Add your address"}
          </Link>
        }
      >
        <p className="font-semibold text-dark">{customer.name}</p>
        <p className="text-dark/70">{customer.phone}</p>
        <p className="mt-1 whitespace-pre-line text-dark/70">
          {customer.address ? [customer.address, customer.city].filter(Boolean).join(", ") : "Save your address once and checkout fills it in for you."}
        </p>
      </Panel>
    </>
  );
}
