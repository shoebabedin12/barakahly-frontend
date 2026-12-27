import Link from "next/link";
import { CategoryCarousel } from "@/components/CategoryCarousel";
import { CategoryProductRow } from "@/components/CategoryProductRow";
import { FlashDeals } from "@/components/FlashDeals";
import { HeroSlider } from "@/components/HeroSlider";
import { ProductCard } from "@/components/ProductCard";
import { PromoBanners } from "@/components/PromoBanners";
import { ShoppingPromises } from "@/components/ShoppingPromises";
import { pricing } from "@/lib/pricing";
import { getCheckoutOptions, getHome, getSettings } from "@/lib/queries";

export default async function HomePage() {
  const [home, settings, options] = await Promise.all([
    getHome(),
    getSettings().catch(() => null),
    getCheckoutOptions().catch(() => null),
  ]);
  // Banners without a position (older API) count as hero slides.
  const heroBanners = home.banners.filter((banner) => (banner.position ?? "hero") === "hero");
  const promoBanners = home.banners.filter((banner) => banner.position === "promo");

  // The home page only promotes what can be bought right now.
  const deals = home.flash_deals
    .filter((product) => product.in_stock && pricing(product).discountPct > 0)
    .sort((a, b) => pricing(b).discountPct - pricing(a).discountPct)
    .slice(0, 5);
  const dealIds = new Set(deals.map((product) => product.id));
  const bestSellers = home.best_sellers.filter((product) => product.in_stock);
  const featured = home.featured_products.filter((product) => product.in_stock && !dealIds.has(product.id));

  return (
    <div className="pb-10">
      {heroBanners.length > 0 && (
        <section className="mx-auto max-w-[100rem] sm:px-5 sm:pt-4">
          <HeroSlider banners={heroBanners} />
        </section>
      )}

      <ShoppingPromises options={options} />

      {home.categories.length > 0 && (
        <section className="mx-auto max-w-[100rem] px-3 py-4 sm:px-5">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="text-2xl font-extrabold tracking-tight text-dark sm:text-3xl">Shop by category</h2>
            <Link href="/products" className="shrink-0 py-2 text-sm font-semibold text-primary underline underline-offset-4">
              See all
            </Link>
          </div>
          <CategoryCarousel categories={home.categories} />
        </section>
      )}

      <FlashDeals products={deals} endsAt={settings?.flash_deal_ends_at ?? null} />

      <CategoryProductRow title="Best sellers" viewAllHref="/products" products={bestSellers} />

      <PromoBanners banners={promoBanners.slice(0, 2)} />

      {featured.length > 0 && (
        <section className="mx-auto max-w-[100rem] px-3 py-6 sm:px-5">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="text-2xl font-extrabold tracking-tight text-dark sm:text-3xl">Featured products</h2>
            <Link href="/products" className="shrink-0 py-2 text-sm font-semibold text-primary underline underline-offset-4">
              See all
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      <PromoBanners banners={promoBanners.slice(2, 4)} />
    </div>
  );
}
