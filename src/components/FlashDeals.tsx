"use client";

import Image from "next/image";
import Link from "next/link";
import { LOW_STOCK, pricing } from "@/lib/pricing";
import type { ProductListItem } from "@/lib/types";
import { DealCountdown } from "./DealCountdown";
import { ProductCard } from "./ProductCard";
import { useCardCart } from "./useCardCart";

/** The biggest discount, shown large. */
function LeadDeal({ product }: { product: ProductListItem }) {
  const { add, busy } = useCardCart(product);
  const { price, was, discountPct } = pricing(product);

  return (
    <article className="relative col-span-2 flex flex-col overflow-hidden rounded-3xl bg-[#F8F4E9] text-[#1B1B1B] lg:row-span-2">
      <div className="relative aspect-4/3 w-full overflow-hidden bg-white lg:aspect-auto lg:min-h-72 lg:flex-1">
        {product.image && (
          <Image src={product.image} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        )}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 p-5 sm:p-7">
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-5xl font-extrabold tracking-tight text-[#C81E1E] sm:text-6xl">{discountPct}% off</p>
          <h3 className="mt-2 line-clamp-2 text-base font-semibold sm:text-lg">
            <Link href={`/products/${product.slug}`} className="after:absolute after:inset-0">
              {product.name}
            </Link>
          </h3>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2.5">
            <span className="text-2xl font-extrabold text-[#0B3D2E]">{price.toFixed(0)} &#2547;</span>
            {was && <span className="text-base text-black/60 line-through">{was.toFixed(0)} &#2547;</span>}
            {product.stock <= LOW_STOCK && (
              <span className="text-sm font-semibold text-[#C81E1E]">Only {product.stock} left</span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => add("buy")}
          disabled={busy}
          className="relative z-10 min-h-12 w-full rounded-full bg-[#D9AE55] px-8 text-base font-bold text-[#1B1B1B] transition hover:bg-[#E9C46A] disabled:opacity-60 sm:w-auto"
        >
          {busy ? "Please wait..." : "Buy now"}
        </button>
      </div>
    </article>
  );
}

/** Home page deals: one lead offer and up to four more on a brand-green band. Expects in-stock, discounted products. */
export function FlashDeals({ products, endsAt }: { products: ProductListItem[]; endsAt: string | null }) {
  if (products.length === 0) return null;
  const [lead, ...rest] = products;

  return (
    <section className="my-6 bg-[#0B3D2E] py-8 sm:my-8 sm:py-12 dark:bg-[#12382B]" aria-labelledby="flash-deals">
      <div className="mx-auto max-w-[100rem] px-3 sm:px-5">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 sm:mb-7">
          <h2 id="flash-deals" className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Flash deals
          </h2>
          <DealCountdown endsAt={endsAt} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <LeadDeal product={lead} />
          {rest.slice(0, 4).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
