import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/**
 * Laravel's public/robots.txt allowed everything; private pages (account,
 * cart, checkout, order receipts) are kept out of the index here as well.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/account", "/cart", "/checkout", "/order-success", "/login", "/register", "/api/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
