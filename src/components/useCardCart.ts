"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addToCart } from "@/lib/cart";
import type { ProductListItem } from "@/lib/types";
import { useCart } from "./CartProvider";
import { type QuickViewIntent, useQuickView } from "./QuickViewProvider";

/**
 * Add to cart / buy straight from a product card. Products with colours or
 * sizes open the quick view to choose first; everything else is one tap.
 */
export function useCardCart(product: ProductListItem) {
  const router = useRouter();
  const { refreshCart, openCart } = useCart();
  const { openQuickView } = useQuickView();
  const [busy, setBusy] = useState(false);

  async function add(intent: QuickViewIntent) {
    if (product.has_variants) {
      openQuickView(product.slug, intent);
      return;
    }
    setBusy(true);
    try {
      await addToCart(product.id, null, 1);
      await refreshCart();
      if (intent === "buy") router.push("/checkout");
      else openCart();
    } catch {
      // Stock may have changed since the page loaded; the quick view shows the current state.
      openQuickView(product.slug, intent);
    } finally {
      setBusy(false);
    }
  }

  return { add, busy };
}
