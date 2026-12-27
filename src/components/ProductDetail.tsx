"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { trackViewContent } from "@/lib/tracking";
import { useCart } from "./CartProvider";
import { addToCart } from "@/lib/cart";
import { ApiError } from "@/lib/api";
import { recordRecentlyViewed } from "@/lib/recentlyViewed";
import { whatsappUrl } from "@/lib/whatsapp";
import { deliveryTime } from "@/lib/delivery";
import { LOW_STOCK, variantPricing } from "@/lib/pricing";
import { ProductCard } from "./ProductCard";
import { IconBanknotes, IconChevronDown, IconShoppingBag, IconTruck } from "./icons";
import type { ProductDetail as ProductDetailType, ProductListItem, ShippingZone } from "@/lib/types";

interface ProductDetailProps {
  product: ProductDetailType;
  whatsapp: string | null;
  shippingZones: ShippingZone[];
  hasCashOnDelivery: boolean;
  related: ProductListItem[];
}

export function ProductDetail({ product, whatsapp, shippingZones, hasCashOnDelivery, related }: ProductDetailProps) {
  const { refreshCart, openCart } = useCart();
  const router = useRouter();

  useEffect(() => {
    recordRecentlyViewed(product.slug);
    trackViewContent(product);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per product
  }, [product.slug]);

  // Start on an option that can actually be bought, when there is one.
  const firstVariant = product.variants.find((variant) => variant.stock > 0);
  const [colorId, setColorId] = useState<number | null>(firstVariant?.color_id ?? product.colors[0]?.id ?? null);
  const [sizeId, setSizeId] = useState<number | null>(firstVariant?.size_id ?? product.sizes[0]?.id ?? null);
  const [quantity, setQuantity] = useState(1);
  // null = follow the selected color/variant's own image; a number = the visitor
  // explicitly picked a thumbnail or nav arrow, which overrides that until the color changes again.
  const [manualImage, setManualImage] = useState<number | null>(null);
  const [status, setStatus] = useState<{ type: "idle" | "success" | "error"; message?: string }>({
    type: "idle",
  });
  const [submitting, setSubmitting] = useState<"cart" | "buy" | null>(null);
  // Read after mount so the server and client render the same WhatsApp link first.
  const [pageUrl, setPageUrl] = useState("");
  useEffect(() => {
    Promise.resolve().then(() => setPageUrl(window.location.href));
  }, []);

  // On phones a buy bar covers the bottom navigation whenever the main Buy Now button is off screen.
  const buyButtonRef = useRef<HTMLButtonElement>(null);
  const [showBuyBar, setShowBuyBar] = useState(false);
  useEffect(() => {
    const button = buyButtonRef.current;
    if (!button) return;
    const observer = new IntersectionObserver(([entry]) => setShowBuyBar(!entry.isIntersecting), {
      // Behind the sticky header or the bottom navigation counts as off screen.
      rootMargin: "-72px 0px -72px 0px",
    });
    observer.observe(button);
    return () => observer.disconnect();
  }, []);

  const hasVariants = product.variants.length > 0;

  const selectedVariant = useMemo(() => {
    if (!hasVariants) return null;
    return (
      product.variants.find(
        (variant) =>
          (product.colors.length === 0 || variant.color_id === colorId) &&
          (product.sizes.length === 0 || variant.size_id === sizeId)
      ) ?? null
    );
  }, [hasVariants, product.variants, product.colors.length, product.sizes.length, colorId, sizeId]);

  const selectedColor = useMemo(
    () => product.colors.find((color) => color.id === colorId) ?? null,
    [product.colors, colorId]
  );

  // A size-specific variant photo wins over the color's own photo, which wins over the gallery order.
  const colorImage = selectedVariant?.image ?? selectedColor?.image ?? null;
  const colorImageIndex = colorImage ? product.images.indexOf(colorImage) : -1;
  const activeImage =
    manualImage ?? (colorImage ? (colorImageIndex >= 0 ? colorImageIndex : -1) : 0);
  const mainImage = manualImage !== null ? product.images[manualImage] : colorImage ?? product.images[0];

  const { price, was: originalPrice, discountPct } = variantPricing(product, selectedVariant);
  const stock = hasVariants ? selectedVariant?.stock ?? 0 : product.stock;
  const canAddToCart = hasVariants ? selectedVariant !== null && stock > 0 : stock > 0;

  async function handleAddToCart(intent: "cart" | "buy") {
    setSubmitting(intent);
    setStatus({ type: "idle" });

    try {
      await addToCart(product.id, selectedVariant?.id, quantity);
      await refreshCart();
      if (intent === "buy") {
        router.push("/checkout");
        return;
      }
      setStatus({ type: "success", message: "Added to cart." });
      openCart();
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof ApiError ? error.message : "Could not add to cart.",
      });
    } finally {
      setSubmitting(null);
    }
  }

  const options = [selectedColor?.name, product.sizes.find((size) => size.id === sizeId)?.name]
    .filter(Boolean)
    .join(", ");
  const whatsappOrderUrl = whatsapp
    ? whatsappUrl(
        whatsapp,
        `Assalamu alaikum, I want to order:\n${product.name}${options ? ` (${options})` : ""}\nQuantity: ${quantity}\nPrice: ${price.toFixed(0)} Tk\n${pageUrl}`.trim()
      )
    : null;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-4 sm:py-8">
      {/* Gallery and buy box get their own grid, so the sticky gallery stops
          here instead of sliding over the description below. */}
      <div className="grid gap-5 md:grid-cols-2 md:items-start md:gap-10">
        <div className="flex min-w-0 flex-col-reverse gap-3 sm:flex-row sm:items-start sm:gap-4 md:sticky md:top-[calc(var(--header-h,9.5rem)+1rem)]">
          {product.images.length > 1 && (
            <div className="hide-scrollbar flex shrink-0 gap-2 overflow-x-auto sm:flex-col sm:gap-3">
              {product.images.map((image, index) => (
                <button
                  key={image}
                  type="button"
                  onClick={() => setManualImage(index)}
                  aria-label={`Show photo ${index + 1} of ${product.images.length}`}
                  aria-current={index === activeImage}
                  className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-black/5 transition sm:h-20 sm:w-20 dark:bg-white/5 ${
                    index === activeImage
                      ? "border-secondary"
                      : "border-black/10 hover:border-black/30 dark:border-white/10"
                  }`}
                >
                  <Image src={image} alt="" fill sizes="80px" className="object-contain" />
                </button>
              ))}
            </div>
          )}

          <div className="relative -mx-4 aspect-square min-w-0 overflow-hidden bg-white sm:mx-0 sm:flex-1 sm:rounded-2xl dark:bg-white/5">
            {discountPct > 0 && (
              <span className="absolute left-0 top-4 z-10 rounded-r-full bg-[#C81E1E] py-1.5 pl-3.5 pr-4 text-lg font-extrabold text-white">
                {discountPct}% off
              </span>
            )}
            {mainImage && (
              <Image
                key={mainImage}
                src={mainImage}
                alt={product.name}
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-contain"
                priority
              />
            )}

            {product.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setManualImage(
                      (Math.max(activeImage, 0) - 1 + product.images.length) % product.images.length
                    )
                  }
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-dark shadow-md transition hover:bg-white dark:bg-elevated/90 dark:text-background"
                >
                  <IconChevronDown className="h-4 w-4 rotate-90" />
                </button>
                <button
                  type="button"
                  onClick={() => setManualImage((Math.max(activeImage, 0) + 1) % product.images.length)}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-dark shadow-md transition hover:bg-white dark:bg-elevated/90 dark:text-background"
                >
                  <IconChevronDown className="h-4 w-4 -rotate-90" />
                </button>
              </>
            )}
          </div>
        </div>

        <div>
          {product.category?.slug && (
            <Link
              href={`/products?category=${product.category.slug}`}
              className="mb-1 inline-block py-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              {product.category.name}
            </Link>
          )}
          <h1 className="text-xl font-bold leading-snug text-dark sm:text-3xl">{product.name}</h1>

          {product.reviews_count > 0 && (
            <p className="mt-1 text-sm text-dark/60">
              &#9733; {product.average_rating.toFixed(1)} ({product.reviews_count} reviews)
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-4xl font-extrabold tracking-tight text-primary">{price.toFixed(0)} &#2547;</span>
            {originalPrice && (
              <span className="text-lg text-dark/60 line-through">{originalPrice.toFixed(0)} &#2547;</span>
            )}
            {discountPct > 0 && (
              <span className="text-base font-bold text-danger">
                You save {(originalPrice! - price).toFixed(0)} &#2547;
              </span>
            )}
          </div>

          {product.colors.length > 0 && (
            <div className="mt-6">
              <p className="mb-2 text-sm font-medium text-dark">Color</p>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((color) => (
                  <button
                    key={color.id}
                    onClick={() => {
                      setColorId(color.id);
                      setManualImage(null);
                    }}
                    type="button"
                    aria-pressed={colorId === color.id}
                    className={`h-11 rounded-full border px-5 text-sm ${
                      colorId === color.id
                        ? "border-primary bg-primary text-background"
                        : "border-black/15 dark:border-white/20"
                    }`}
                  >
                    {color.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.sizes.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-sm font-medium text-dark">Size</p>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size.id}
                    onClick={() => setSizeId(size.id)}
                    type="button"
                    aria-pressed={sizeId === size.id}
                    className={`h-11 min-w-11 rounded-full border px-4 text-sm ${
                      sizeId === size.id
                        ? "border-primary bg-primary text-background"
                        : "border-black/15 dark:border-white/20"
                    }`}
                  >
                    {size.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5">
            {!canAddToCart ? (
              <p className="mb-3 text-sm font-semibold text-danger">
                {hasVariants && !selectedVariant ? "Please select the available options." : "Out of stock."}
              </p>
            ) : stock <= LOW_STOCK ? (
              <p className="mb-3 text-sm font-bold text-danger">Only {stock} left in stock</p>
            ) : (
              <p className="mb-3 text-sm font-medium text-success">In stock</p>
            )}

            <div className="flex items-center gap-3">
              <div className="flex items-center overflow-hidden rounded-full border border-black/10 bg-background dark:border-white/15 dark:bg-white/5">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  className="flex h-11 w-11 cursor-pointer items-center justify-center text-lg font-medium text-dark transition hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10"
                  aria-label="Decrease quantity"
                >
                  &minus;
                </button>
                <span className="w-10 text-center text-base font-semibold text-primary">{quantity}</span>
                <button
                  onClick={() => setQuantity((q) => Math.min(stock || 1, q + 1))}
                  disabled={quantity >= stock}
                  className="flex h-11 w-11 cursor-pointer items-center justify-center text-lg font-medium text-dark transition hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>

              <button
                onClick={() => handleAddToCart("cart")}
                disabled={!canAddToCart || submitting !== null}
                className="flex-1 rounded-full border-2 border-primary px-6 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary/5 disabled:opacity-50"
              >
                {submitting === "cart" ? "Adding..." : "Add to cart"}
              </button>
            </div>

            <button
              ref={buyButtonRef}
              type="button"
              onClick={() => handleAddToCart("buy")}
              disabled={!canAddToCart || submitting !== null}
              className="mt-3 w-full rounded-full bg-primary px-6 py-4 text-lg font-bold text-background transition hover:opacity-90 disabled:opacity-50"
            >
              {submitting === "buy" ? "Please wait..." : "Buy now"}
            </button>

            {whatsappOrderUrl && (
              <a
                href={whatsappOrderUrl}
                target="_blank"
                rel="noopener"
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#25D366] px-6 py-3 text-sm font-semibold text-dark transition hover:bg-[#25D366]/10"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 text-[#25D366]" aria-hidden="true">
                  <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.04 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.41 9.41 0 1 1 7.99 4.42zm8-17.43A11.3 11.3 0 0 0 12.04.75C5.8.75.73 5.82.72 12.06c0 2 .52 3.94 1.51 5.65L.63 23.25l5.67-1.49a11.3 11.3 0 0 0 5.4 1.38h.01c6.24 0 11.31-5.08 11.32-11.32 0-3.02-1.18-5.87-3.32-8z" />
                </svg>
                Order on WhatsApp
              </a>
            )}

            {status.type !== "idle" && (
              <p className={`mt-3 text-sm ${status.type === "success" ? "text-success" : "text-danger"}`}>
                {status.message}
              </p>
            )}

            {(shippingZones.length > 0 || hasCashOnDelivery) && (
              <ul className="mt-5 space-y-2.5 rounded-xl border border-black/10 bg-black/[0.02] p-4 text-sm dark:border-white/10 dark:bg-white/5">
                {shippingZones.map((zone) => (
                  <li key={zone.id} className="flex items-start gap-2.5 text-dark/80">
                    <IconTruck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      <span className="font-semibold text-dark">{zone.name}:</span> {Number(zone.charge).toFixed(0)} &#2547;
                      {" · "}
                      {deliveryTime(zone.name)}
                    </span>
                  </li>
                ))}
                {hasCashOnDelivery && (
                  <li className="flex items-start gap-2.5 text-dark/80">
                    <IconBanknotes className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      <span className="font-semibold text-dark">Cash on Delivery available</span> · pay when you receive it
                    </span>
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>
      </div>

      {product.description && (
        <div className="border-t border-black/10 pt-6 text-sm leading-relaxed text-dark/80 dark:border-white/10">
          <p className="mb-2 font-semibold text-dark">Description</p>
          <div
            className="rich-content [&_p]:mb-3 [&_a]:text-primary [&_a]:underline
              [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mb-1
              [&_table]:mb-3 [&_table]:block [&_table]:w-full [&_table]:overflow-x-auto [&_table]:border-collapse
              [&_td]:border [&_td]:border-black/10 [&_td]:p-2 [&_td]:align-top dark:[&_td]:border-white/10
              [&_th]:border [&_th]:border-black/10 [&_th]:bg-black/5 [&_th]:p-2 [&_th]:text-left [&_th]:font-semibold [&_th]:text-dark
              dark:[&_th]:border-white/10 dark:[&_th]:bg-white/10
              [&_img]:my-4 [&_img]:rounded-xl"
            dangerouslySetInnerHTML={{ __html: product.description }}
          />
        </div>
      )}

      {product.reviews.length > 0 && (
        <section className="border-t border-black/10 pt-6 dark:border-white/10">
          <h2 className="mb-4 text-xl font-semibold text-dark">
            Customer Reviews{" "}
            <span className="text-base font-normal text-dark/60">
              &#9733; {product.average_rating.toFixed(1)} ({product.reviews_count})
            </span>
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {product.reviews.map((review) => (
              <li key={review.id} className="rounded-xl border border-black/10 p-4 dark:border-white/10">
                <p className="text-secondary" aria-label={`${review.rating} out of 5`}>
                  {"★".repeat(review.rating)}
                  <span className="text-dark/20">{"★".repeat(5 - review.rating)}</span>
                </p>
                {review.comment && <p className="mt-2 text-sm text-dark/80">{review.comment}</p>}
                <p className="mt-2 text-xs text-dark/50">
                  {review.customer_name} · {new Date(review.created_at).toLocaleDateString("en-GB")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {related.length > 0 && (
        <section className="border-t border-black/10 pt-6 dark:border-white/10">
          <h2 className="mb-4 text-xl font-semibold text-dark">Similar Products</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {showBuyBar && canAddToCart && (
        <div
          className="fixed inset-x-0 bottom-0 z-[45] border-t border-black/10 bg-white px-4 pt-2.5 sm:hidden dark:border-white/10 dark:bg-elevated"
          style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 0.625rem)" }}
        >
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 leading-tight">
              <span className="block text-xl font-extrabold text-primary">{price.toFixed(0)} &#2547;</span>
              {originalPrice && (
                <span className="block text-xs text-dark/60 line-through">{originalPrice.toFixed(0)} &#2547;</span>
              )}
            </p>
            <button
              type="button"
              onClick={() => handleAddToCart("cart")}
              disabled={submitting !== null}
              aria-label="Add to cart"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-primary text-primary disabled:opacity-50"
            >
              <IconShoppingBag className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => handleAddToCart("buy")}
              disabled={submitting !== null}
              className="h-12 shrink-0 rounded-full bg-primary px-8 text-base font-bold text-background disabled:opacity-50"
            >
              {submitting === "buy" ? "Please wait..." : "Buy now"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
