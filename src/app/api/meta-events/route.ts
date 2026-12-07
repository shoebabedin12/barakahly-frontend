import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { getSettings } from "@/lib/queries";

/**
 * Server-side Meta Conversions API relay (port of Laravel's
 * App\Services\MetaConversionsApiService). src/lib/tracking.ts fires each
 * Pixel event and posts the same event here with the same event_id; Meta
 * deduplicates the pair, and the server copy still lands when an ad blocker
 * or iOS stops the Pixel. Nginx sends /api/v1 to the Nest API, so this
 * /api/meta-events route is served by the storefront.
 *
 * Pixel ID comes from settings (admin-editable, public). The access token
 * is a secret: META_CONVERSIONS_API_TOKEN in the storefront's server env
 * (same name Laravel used). Without either, this is a silent no-op.
 */

const ALLOWED_EVENTS = new Set(["ViewContent", "AddToCart", "InitiateCheckout", "Purchase"]);
const GRAPH_API_VERSION = "v21.0";

interface MetaEventBody {
  event_name?: unknown;
  event_id?: unknown;
  event_source_url?: unknown;
  custom_data?: unknown;
  user?: { email?: unknown; phone?: unknown } | null;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Only the fields our tracker sends, with sane types - never forward arbitrary input to Meta. */
function sanitizeCustomData(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object") return {};
  const data = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {
    currency: "BDT",
    // product_group = a product with color/size variants (feed g:item_group_id).
    content_type: data.content_type === "product_group" ? "product_group" : "product",
  };

  if (Array.isArray(data.content_ids)) {
    out.content_ids = data.content_ids.slice(0, 100).map((id) => String(id).slice(0, 64));
  }
  if (typeof data.value === "number" && Number.isFinite(data.value) && data.value >= 0 && data.value < 10_000_000) {
    out.value = data.value;
  }
  if (typeof data.num_items === "number" && Number.isInteger(data.num_items) && data.num_items >= 0 && data.num_items < 10_000) {
    out.num_items = data.num_items;
  }
  if (typeof data.content_name === "string") {
    out.content_name = data.content_name.slice(0, 200);
  }

  return out;
}

export async function POST(request: NextRequest) {
  const token = process.env.META_CONVERSIONS_API_TOKEN;
  if (!token) return new Response(null, { status: 204 });

  let body: MetaEventBody;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "Invalid JSON" }, { status: 400 });
  }

  const eventName = typeof body.event_name === "string" ? body.event_name : "";
  const eventId = typeof body.event_id === "string" ? body.event_id.slice(0, 100) : "";

  if (!ALLOWED_EVENTS.has(eventName) || !eventId) {
    return Response.json({ message: "Invalid event" }, { status: 422 });
  }

  const pixelId = await getSettings()
    .then((settings) => settings.facebook_pixel_id)
    .catch(() => null);

  if (!pixelId) return new Response(null, { status: 204 });

  // Same user_data Laravel built: IP + UA, hashed email/phone, _fbp/_fbc cookies.
  const userData: Record<string, unknown> = {};

  // Cloudflare -> Nginx -> here: Cloudflare's header is the visitor's IP.
  const ip =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (ip) userData.client_ip_address = ip;

  const userAgent = request.headers.get("user-agent");
  if (userAgent) userData.client_user_agent = userAgent;

  const email = typeof body.user?.email === "string" ? body.user.email.trim().toLowerCase() : "";
  if (email) userData.em = [sha256(email)];

  const phone = typeof body.user?.phone === "string" ? body.user.phone.replace(/\D/g, "") : "";
  if (phone) userData.ph = [sha256(phone)];

  const fbp = request.cookies.get("_fbp")?.value;
  if (fbp) userData.fbp = fbp;

  const fbc = request.cookies.get("_fbc")?.value;
  if (fbc) userData.fbc = fbc;

  // Only accept a source URL on our own site (falls back to the referer).
  // request.nextUrl is http://... behind Nginx, so use the public URL.
  const origin = (process.env.NEXT_PUBLIC_APP_URL ?? "https://barakahly.com").replace(/\/+$/, "");
  const claimedUrl = typeof body.event_source_url === "string" ? body.event_source_url : "";
  const sourceUrl = claimedUrl.startsWith(origin) ? claimedUrl : request.headers.get("referer") ?? origin;

  const event = {
    event_name: eventName,
    event_time: Math.floor(Date.now() / 1000),
    event_id: eventId,
    action_source: "website",
    event_source_url: sourceUrl,
    user_data: userData,
    custom_data: sanitizeCustomData(body.custom_data),
  };

  try {
    const form = new URLSearchParams({
      data: JSON.stringify([event]),
      access_token: token,
    });

    const response = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(pixelId)}/events`, {
      method: "POST",
      body: form,
      cache: "no-store",
    });

    if (!response.ok) {
      console.warn("Meta Conversions API send failed:", response.status, await response.text().catch(() => ""));
    }
  } catch (error) {
    console.warn("Meta Conversions API send failed:", error);
  }

  return new Response(null, { status: 204 });
}
