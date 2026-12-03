import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/ProductDetail";
import { ApiError } from "@/lib/api";
import { getProduct, getSettings } from "@/lib/queries";
import { jsonLd, SITE_URL, stripHtml, truncate } from "@/lib/seo";
import type { ProductDetail as ProductDetailType } from "@/lib/types";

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

/** Port of the og_meta / twitter / product:price block in frontend/products/show.blade.php. */
export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const [product, settings] = await Promise.all([
    getProduct(slug).catch(() => null),
    getSettings().catch(() => null),
  ]);

  if (!product) return {};

  const siteName = settings?.site_name || "Barakahly";
  const description = truncate(stripHtml(product.description) || settings?.meta_description || "", 200) || undefined;
  const image = product.images[0];
  const url = `/products/${product.slug}`;

  return {
    title: `${product.name} — ${siteName}`,
    description,
    alternates: { canonical: url },
    openGraph: {
      // Next's OpenGraph types don't include "product"; og:type is set via `other` below.
      siteName,
      title: product.name,
      description,
      url,
      images: image ? [{ url: image, width: 1200, height: 1200 }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: product.name,
      description,
      images: image ? [image] : undefined,
    },
    other: {
      "og:type": "product",
      "product:price:amount": String(product.discount_price ?? product.price),
      "product:price:currency": "BDT",
    },
  };
}

function productSchema(product: ProductDetailType, url: string) {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org/",
    "@type": "Product",
    name: product.name,
    image: product.images,
    description: stripHtml(product.description) || undefined,
    sku: product.sku,
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "BDT",
      price: String(product.discount_price ?? product.price),
      availability: product.in_stock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  if (product.brand) {
    schema.brand = { "@type": "Brand", name: product.brand.name };
  }

  if (product.reviews_count > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: String(product.average_rating),
      reviewCount: product.reviews_count,
    };
  }

  return schema;
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await loadProduct(slug);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(productSchema(product, `${SITE_URL}/products/${product.slug}`)) }}
      />
      <ProductDetail product={product} />
    </>
  );
}
