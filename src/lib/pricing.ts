import type { ProductListItem, ProductVariant } from "./types";

export function pricing(product: Pick<ProductListItem, "price" | "discount_price">) {
  const hasDiscount = product.discount_price !== null && product.discount_price < product.price;
  const price = hasDiscount ? product.discount_price! : product.price;
  return {
    price,
    /** The crossed-out price, or null when the product isn't discounted. */
    was: hasDiscount ? product.price : null,
    discountPct: hasDiscount ? Math.round((1 - price / product.price) * 100) : 0,
  };
}

/** Prices for the chosen colour/size (null = none chosen), matching what the cart charges. */
export function variantPricing(product: Pick<ProductListItem, "price" | "discount_price">, variant: ProductVariant | null) {
  // A variant without its own price is sold at the product's.
  return pricing(variant && (variant.price || variant.discount_price) ? variant : product);
}

/** At or below this many left, cards and product pages say how many remain. */
export const LOW_STOCK = 3;
