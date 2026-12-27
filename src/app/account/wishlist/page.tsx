"use client";

import { useEffect, useState } from "react";
import { Empty, FormMessage, LoadFailed, Loading, PageTitle, Panel } from "@/components/account";
import { useAuth } from "@/components/AuthProvider";
import { IconXMark } from "@/components/icons";
import { ProductCard } from "@/components/ProductCard";
import { getWishlist } from "@/lib/queries";
import type { ProductListItem } from "@/lib/types";
import { toggleWishlist } from "@/lib/wishlist";

export default function AccountWishlistPage() {
  const { customer, setCustomer } = useAuth();
  const [products, setProducts] = useState<ProductListItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getWishlist()
      .then(setProducts)
      .catch(() => setFailed(true));
  }, [attempt]);

  async function handleRemove(product: ProductListItem) {
    setBusyId(product.id);
    setError(null);
    try {
      await toggleWishlist(product.id);
      setProducts((prev) => prev?.filter((p) => p.id !== product.id) ?? null);
      // Keeps the count on the overview right.
      if (customer) setCustomer({ ...customer, wishlist_count: Math.max(0, customer.wishlist_count - 1) });
    } catch {
      setError(`Could not remove ${product.name}. Try again.`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageTitle>Wishlist</PageTitle>
      {error && <FormMessage tone="danger">{error}</FormMessage>}

      {products && products.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
          {products.map((product) => (
            <li key={product.id} className="relative flex">
              <ProductCard product={product} showWishlist={false} className="w-full" />
              <button
                type="button"
                onClick={() => handleRemove(product)}
                disabled={busyId === product.id}
                aria-label={`Remove ${product.name} from wishlist`}
                title="Remove from wishlist"
                className="absolute right-2 top-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#1B1B1B] shadow transition hover:text-[#C81E1E] disabled:opacity-60"
              >
                <IconXMark className="h-5 w-5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Panel>
          {failed ? (
            <LoadFailed
              what="your wishlist"
              onRetry={() => {
                setFailed(false);
                setAttempt((n) => n + 1);
              }}
            />
          ) : products === null ? (
            <Loading what="your wishlist" />
          ) : (
            <Empty title="Nothing saved yet" text="Tap the heart on a product to keep it here for later." href="/products" action="Browse products" />
          )}
        </Panel>
      )}
    </>
  );
}
