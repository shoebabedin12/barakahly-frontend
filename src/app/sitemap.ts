import type { MetadataRoute } from "next";
import { getSeoCatalog, SITE_URL } from "@/lib/seo";

// Rebuilt at most hourly (the catalog fetch also revalidates hourly).
export const revalidate = 3600;

/** Port of Laravel's SitemapController (minus /blog, which the storefront doesn't have). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, priority: 1.0 },
    { url: `${SITE_URL}/products`, priority: 0.9 },
    { url: `${SITE_URL}/contact`, priority: 0.4 },
    { url: `${SITE_URL}/privacy-policy`, priority: 0.3 },
    { url: `${SITE_URL}/terms-and-conditions`, priority: 0.3 },
    { url: `${SITE_URL}/refund-policy`, priority: 0.3 },
  ];

  try {
    const { products } = await getSeoCatalog();

    return [
      ...staticPages,
      ...products.map((product) => ({
        url: `${SITE_URL}/products/${encodeURIComponent(product.slug)}`,
        lastModified: product.updated_at ?? undefined,
        priority: 0.7,
      })),
    ];
  } catch (error) {
    // API down at build/revalidate time: serve the static pages rather than a 500.
    console.warn("sitemap: catalog unavailable", error);
    return staticPages;
  }
}
