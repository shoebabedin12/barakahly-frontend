"use client";

import Link from "next/link";
import { useRef } from "react";
import { CarouselArrows, CarouselDots } from "./CarouselControls";
import { ProductCard } from "./ProductCard";
import { useScrollPager } from "./useScrollPager";
import type { ProductListItem } from "@/lib/types";

export function CategoryProductRow({
  title,
  viewAllHref,
  products,
}: {
  title: string;
  viewAllHref: string;
  products: ProductListItem[];
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const pager = useScrollPager(rowRef, products.length);

  if (products.length === 0) return null;

  return (
    <section className="mx-auto max-w-[100rem] px-3 py-6 sm:px-5">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-2xl font-extrabold tracking-tight text-dark sm:text-3xl">{title}</h2>
        <Link href={viewAllHref} className="shrink-0 py-2 text-sm font-semibold text-primary underline underline-offset-4">
          See all
        </Link>
      </div>

      <div className="relative">
        <div
          ref={rowRef}
          className="hide-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth p-px pb-2 sm:gap-4 [&>*]:snap-start"
        >
          {products.map((product) => (
            <ProductCard key={product.id} product={product} className="w-44 shrink-0 sm:w-60 xl:w-72" />
          ))}
        </div>

        <CarouselArrows
          label={title}
          canPrev={pager.canPrev}
          canNext={pager.canNext}
          onPrev={pager.prev}
          onNext={pager.next}
          top="top-[30%]"
        />
      </div>

      <CarouselDots label={title} page={pager.page} pageCount={pager.pageCount} onSelect={pager.goTo} />
    </section>
  );
}
