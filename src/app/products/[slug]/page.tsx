import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/ProductDetail";
import { ApiError } from "@/lib/api";
import { getCheckoutOptions, getProduct, getProducts, getSettings } from "@/lib/queries";
import type { ProductDetail as ProductDetailType, ProductListItem } from "@/lib/types";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

async function loadProduct(slug: string): Promise<ProductDetailType> {
  try {
    return await getProduct(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}

async function loadRelated(product: ProductDetailType): Promise<ProductListItem[]> {
  if (!product.category?.slug) return [];
  const res = await getProducts({ category: product.category.slug, per_page: 9 });
  return res.data.filter((item) => item.id !== product.id).slice(0, 8);
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await loadProduct(slug);

  // Everything around the product is a nice-to-have: if one of these calls fails,
  // the product page still renders, just without that block.
  const [settings, options, related] = await Promise.all([
    getSettings().catch(() => null),
    getCheckoutOptions().catch(() => null),
    loadRelated(product).catch(() => []),
  ]);

  return (
    <ProductDetail
      product={product}
      whatsapp={settings?.whatsapp ?? null}
      shippingZones={options?.shipping_zones ?? []}
      hasCashOnDelivery={options?.payment_methods.some((m) => m.code === "cod") ?? false}
      related={related}
    />
  );
}
