"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ProductListItem } from "@/lib/types";
import { isAuthenticated } from "@/lib/auth";
import { LOW_STOCK, pricing } from "@/lib/pricing";
import { toggleWishlist } from "@/lib/wishlist";
import { IconHeart, IconShoppingBag } from "./icons";
import { useCardCart } from "./useCardCart";

/** The one product card, used in every grid and row. Pass a width in `className` for scrolling rows. */
export function ProductCard({
  product,
  className = "",
  showWishlist = true,
}: {
  product: ProductListItem;
  className?: string;
  showWishlist?: boolean;
}) {
  const router = useRouter();
  const { add, busy } = useCardCart(product);
  const { price, was, discountPct } = pricing(product);

  const [wishlisted, setWishlisted] = useState(false);
  const [wishlistBusy, setWishlistBusy] = useState(false);

  async function handleWishlistClick() {
    if (!isAuthenticated()) {
      router.push("/login");
      return;
    }
    setWishlistBusy(true);
    try {
      const res = await toggleWishlist(product.id);
      setWishlisted(res.wishlisted);
    } finally {
      setWishlistBusy(false);
    }
  }

  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-2xl bg-white text-dark ring-1 ring-black/8 transition-shadow hover:shadow-lg dark:bg-elevated dark:ring-white/10 ${className}`}
    >
      <div className="relative aspect-square w-full overflow-hidden bg-black/5 dark:bg-white/5">
        {product.image && (
          <Image
            src={product.image}
            alt=""
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className={`object-cover ${product.in_stock ? "" : "opacity-50 grayscale"}`}
          />
        )}

        {discountPct > 0 && product.in_stock && (
          <span className="absolute left-0 top-3 rounded-r-full bg-[#C81E1E] py-1 pl-2.5 pr-3 text-sm font-extrabold text-white">
            {discountPct}% off
          </span>
        )}

        {showWishlist && (
          <button
            type="button"
            onClick={handleWishlistClick}
            disabled={wishlistBusy}
            aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            className={`absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full transition disabled:opacity-50 ${
              wishlisted ? "bg-[#C81E1E] text-white" : "bg-white/90 text-[#1B1B1B] hover:text-[#C81E1E]"
            }`}
          >
            <IconHeart className="h-4.5 w-4.5" />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="line-clamp-2 min-h-[2.75em] text-sm font-medium leading-snug sm:text-[15px]">
          {/* The link covers the whole card; the buttons sit above it. */}
          <Link href={`/products/${product.slug}`} className="after:absolute after:inset-0">
            {product.name}
          </Link>
        </h3>

        {product.reviews_count > 0 && (
          <p className="mt-1 text-xs text-dark/70">
            <span className="text-secondary">&#9733;</span> {product.average_rating.toFixed(1)} ({product.reviews_count})
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2">
          <span className="text-lg font-extrabold text-primary sm:text-xl">{price.toFixed(0)} &#2547;</span>
          {was && <span className="text-sm text-dark/60 line-through">{was.toFixed(0)} &#2547;</span>}
        </div>

        {product.in_stock && product.stock <= LOW_STOCK && (
          <p className="mt-0.5 text-xs font-semibold text-danger">Only {product.stock} left</p>
        )}

        {product.in_stock ? (
          <button
            type="button"
            onClick={() => add("cart")}
            disabled={busy}
            className="relative z-10 mt-3 flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary/8 px-2 text-sm font-bold text-primary transition hover:bg-primary hover:text-background disabled:opacity-60 dark:bg-white/10 dark:text-dark"
          >
            <IconShoppingBag className="h-4 w-4 shrink-0" />
            {busy ? "Adding..." : product.has_variants ? "Choose options" : "Add to cart"}
          </button>
        ) : (
          <p className="mt-3 flex min-h-11 items-center justify-center rounded-xl bg-black/5 text-sm font-medium text-dark/70 dark:bg-white/5">
            Out of stock
          </p>
        )}
      </div>
    </article>
  );
}
