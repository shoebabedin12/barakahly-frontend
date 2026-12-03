import { getSeoCatalog, SITE_URL, stripHtml } from "@/lib/seo";

/**
 * GET /product-feed.xml - Google Merchant Center / Meta (Facebook &
 * Instagram Shop) product catalog feed. Port of Laravel's
 * ProductFeedController + product-feed.blade.php, with these fixes:
 *
 *  - g:id is the product ID (Laravel used the SKU). The Pixel / GA4 events
 *    send product IDs as content_ids / item_id, and those must equal the
 *    feed's g:id for dynamic ads and conversion matching to work. The SKU
 *    is still sent, as g:mpn.
 *  - g:sale_price only when it's actually lower than the price (Merchant
 *    Center rejects the item otherwise).
 *  - All text is XML-escaped.
 */

export const revalidate = 3600;

function xml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // Strip characters that are illegal in XML 1.0.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

function money(amount: number): string {
  return `${amount.toFixed(2)} BDT`;
}

export async function GET() {
  let catalog;
  try {
    catalog = await getSeoCatalog();
  } catch (error) {
    console.warn("product-feed: catalog unavailable", error);
    return new Response("Feed temporarily unavailable", { status: 503 });
  }

  const items = catalog.products
    .filter((product) => product.image)
    .map((product) => {
      const description = (stripHtml(product.description) || product.name).slice(0, 5000);
      const hasSale = product.discount_price !== null && product.discount_price < product.price;

      return [
        "    <item>",
        `      <g:id>${product.id}</g:id>`,
        `      <title>${xml(product.name)}</title>`,
        `      <description>${xml(description)}</description>`,
        `      <link>${xml(`${SITE_URL}/products/${encodeURIComponent(product.slug)}`)}</link>`,
        `      <g:image_link>${xml(product.image!)}</g:image_link>`,
        `      <g:availability>${product.stock > 0 ? "in stock" : "out of stock"}</g:availability>`,
        "      <g:condition>new</g:condition>",
        `      <g:price>${money(product.price)}</g:price>`,
        hasSale ? `      <g:sale_price>${money(product.discount_price!)}</g:sale_price>` : null,
        `      <g:brand>${xml(product.brand || "Barakahly")}</g:brand>`,
        `      <g:mpn>${xml(product.sku)}</g:mpn>`,
        product.category ? `      <g:product_type>${xml(product.category)}</g:product_type>` : null,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    });

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Barakahly Product Feed</title>
    <link>${xml(SITE_URL)}</link>
    <description>Barakahly product catalog for Google Merchant Center and Facebook/Instagram Shop</description>
${items.join("\n")}
  </channel>
</rss>
`;

  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
