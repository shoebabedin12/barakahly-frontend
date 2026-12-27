import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/ProductDetail";
import { ApiError } from "@/lib/api";
import { getCheckoutOptions, getProduct, getProducts, getSettings } from "@/lib/queries";
import { pricing } from "@/lib/pricing";
import { jsonLd, shareImage, SITE_URL, stripHtml, truncate } from "@/lib/seo";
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
  const res = await getProducts({ category: product.category.slug, per_page: 24 });
  // Buyable products first.
  return res.data
    .filter((item) => item.id !== product.id)
    .sort((a, b) => Number(b.in_stock) - Number(a.in_stock))
    .slice(0, 8);
}

/** What Google, Facebook and WhatsApp show for a product link: its photo, name, price and description. */
export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug).catch(() => null);
  if (!product) return {};

  const { price, was, discountPct } = pricing(product);
  const offer = `${price.toFixed(0)} Tk${was ? ` (was ${was.toFixed(0)} Tk, ${discountPct}% off)` : ""}.`;
  const description = truncate(`${offer} ${stripHtml(product.description)}`.trim(), 200);
  const url = `/products/${product.slug}`;
  const images = product.images[0] ? [{ url: shareImage(product.images[0]), alt: product.name }] : undefined;

  return {
    title: product.name,
    description,
    alternates: { canonical: url },
    openGraph: { siteName: "Barakahly", title: product.name, description, url, images },
    twitter: { card: "summary_large_image", title: product.name, description, images },
  };
}

function productSchema(product: ProductDetailType) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: product.images,
    description: stripHtml(product.description) || undefined,
    sku: product.sku,
    brand: product.brand ? { "@type": "Brand", name: product.brand.name } : undefined,
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/products/${product.slug}`,
      priceCurrency: "BDT",
      price: String(pricing(product).price),
      availability: product.in_stock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
    aggregateRating:
      product.reviews_count > 0
        ? { "@type": "AggregateRating", ratingValue: product.average_rating, reviewCount: product.reviews_count }
        : undefined,
  };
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
    <>
      {/* React moves these into <head>. Next's metadata types have no "product" type. */}
      <meta property="og:type" content="product" />
      <meta property="product:price:amount" content={String(pricing(product).price)} />
      <meta property="product:price:currency" content="BDT" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(productSchema(product)) }} />
      <ProductDetail
        product={product}
        whatsapp={settings?.whatsapp ?? null}
        shippingZones={options?.shipping_zones ?? []}
        hasCashOnDelivery={options?.payment_methods.some((m) => m.code === "cod") ?? false}
        related={related}
      />
    </>
  );
}
