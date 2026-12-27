"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Empty, LoadFailed, Loading, OrderRows, PageTitle, Panel, outlineButton } from "@/components/account";
import { getOrders } from "@/lib/queries";
import type { Order, Paginated } from "@/lib/types";

export default function AccountOrdersPage() {
  return (
    <Suspense fallback={<Loading what="your orders" />}>
      <OrdersContent />
    </Suspense>
  );
}

function OrdersContent() {
  const page = Math.max(1, Math.floor(Number(useSearchParams().get("page"))) || 1);
  const [result, setResult] = useState<{ page: number; orders: Paginated<Order> | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    getOrders(page)
      .then((orders) => current && setResult({ page, orders }))
      .catch(() => current && setResult({ page, orders: null }));
    return () => {
      current = false;
    };
  }, [page, attempt]);

  // Results of another page don't count while this one loads.
  const loaded = result?.page === page ? result : null;
  const orders = loaded?.orders;
  const lastPage = orders?.meta.last_page ?? 1;

  return (
    <>
      <PageTitle>Orders</PageTitle>

      <Panel>
        {!loaded ? (
          <Loading what="your orders" />
        ) : !orders ? (
          <LoadFailed
            what="your orders"
            onRetry={() => {
              setResult(null);
              setAttempt((n) => n + 1);
            }}
          />
        ) : orders.data.length === 0 ? (
          <Empty title="No orders yet" text="When you order something, you can follow the delivery here." href="/products" action="Start shopping" />
        ) : (
          <div className="-my-4">
            <OrderRows orders={orders.data} />
          </div>
        )}
      </Panel>

      {lastPage > 1 && (
        <nav aria-label="Order pages" className="flex items-center justify-between gap-4">
          {page > 1 ? (
            <Link href={`/account/orders?page=${page - 1}`} className={outlineButton}>
              Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-dark/70">
            Page {page} of {lastPage}
          </span>
          {page < lastPage ? (
            <Link href={`/account/orders?page=${page + 1}`} className={outlineButton}>
              Older
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
