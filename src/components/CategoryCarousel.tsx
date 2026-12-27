"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import type { Category } from "@/lib/types";
import { CarouselArrows, CarouselDots } from "./CarouselControls";
import { useScrollPager } from "./useScrollPager";

export function CategoryCarousel({ categories }: { categories: Category[] }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const pager = useScrollPager(rowRef, categories.length);

  return (
    <div className="relative">
      <div
        ref={rowRef}
        data-reveal-stagger
        className="hide-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto sm:gap-6 scroll-smooth pb-2 pt-1 [&>*]:snap-start"
      >
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/products?category=${category.slug}`}
            className="group flex w-28 shrink-0 flex-col items-center gap-3 text-center sm:w-40"
          >
            <div className="relative aspect-4/5 w-full overflow-hidden rounded-b-xl rounded-t-full border-2 border-secondary bg-white p-1 dark:bg-white/5">
              {category.cover_image && (
                <Image
                  src={category.cover_image}
                  alt={category.name}
                  fill
                  sizes="160px"
                  className="rounded-t-full object-cover"
                />
              )}
            </div>
            <p className="text-sm font-semibold leading-snug text-dark group-hover:text-primary group-hover:underline sm:text-base">{category.name}</p>
          </Link>
        ))}
      </div>

      <CarouselArrows
        label="categories"
        canPrev={pager.canPrev}
        canNext={pager.canNext}
        onPrev={pager.prev}
        onNext={pager.next}
        top="top-18 sm:top-25"
      />

      <CarouselDots label="Categories" page={pager.page} pageCount={pager.pageCount} onSelect={pager.goTo} />

    </div>
  );
}
