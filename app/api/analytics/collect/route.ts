import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase";

const GpsSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    accuracy: z.number().min(0).max(100000).optional(),
    capturedAt: z.string().max(40).optional(),
  })
  .optional();

const CollectSchema = z.object({
  session_id: z.string().min(1).max(100),
  event_type: z.enum([
    "page_view",
    "product_view",
    "clickback",
    "cart_add",
    "checkout_start",
    "search",
  ]),
  path: z.string().min(1).max(300),
  referrer: z.string().max(400).optional(),
  utm_source: z.string().max(100).optional(),
  utm_medium: z.string().max(100).optional(),
  utm_campaign: z.string().max(100).optional(),
  target_type: z.string().max(40).optional(),
  target_id: z.string().max(120).optional(),
  label: z.string().max(160).optional(),
  device: z.enum(["mobile", "tablet", "desktop", "unknown"]).optional(),
  consent_granted: z.boolean().optional(),
  gps: GpsSchema,
  metadata: z.record(z.unknown()).optional(),
});

const BOT_RE = /bot|crawl|spider|slurp|bingpreview|lighthouse|headless|pingdom|uptime|wget|curl/i;

function safeDecodeHeader(val: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed === "unknown") return null;
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

function extractEdgeGeo(req: Request, gps?: z.infer<typeof GpsSchema>) {
  const country =
    safeDecodeHeader(req.headers.get("x-vercel-ip-country")) ||
    safeDecodeHeader(req.headers.get("cf-ipcountry"));
  const region =
    safeDecodeHeader(req.headers.get("x-vercel-ip-country-region")) ||
    safeDecodeHeader(req.headers.get("x-vercel-ip-region"));
  const city = safeDecodeHeader(req.headers.get("x-vercel-ip-city"));
  const edgeLat = Number(req.headers.get("x-vercel-ip-latitude"));
  const edgeLng = Number(req.headers.get("x-vercel-ip-longitude"));

  const hasGps = Boolean(gps && Number.isFinite(gps.lat) && Number.isFinite(gps.lng));
  const hasEdge = Boolean(country || city || region);

  return {
    country_code: country ? country.toUpperCase().slice(0, 8) : null,
    region: region ? region.slice(0, 80) : null,
    city: city ? city.slice(0, 80) : null,
    lat: hasGps ? gps!.lat : Number.isFinite(edgeLat) && edgeLat !== 0 ? Number(edgeLat.toFixed(2)) : null,
    lng: hasGps ? gps!.lng : Number.isFinite(edgeLng) && edgeLng !== 0 ? Number(edgeLng.toFixed(2)) : null,
    location_source: hasGps ? "gps" : hasEdge ? "geo_ip" : "none",
  };
}

export async function POST(req: Request) {
  try {
    const ua = req.headers.get("user-agent") || "";
    if (BOT_RE.test(ua)) {
      return new NextResponse(null, { status: 204 });
    }

    const raw = await req.text();
    if (!raw || raw.length > 8192) {
      return new NextResponse(null, { status: 204 });
    }

    const json = JSON.parse(raw);
    const parsed = CollectSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const evt = parsed.data;
    if (evt.path.startsWith("/admin") || evt.path.startsWith("/api")) {
      return new NextResponse(null, { status: 204 });
    }

    const consentGranted = evt.consent_granted !== false;
    const geo = consentGranted ? extractEdgeGeo(req, evt.gps) : null;

    await supabaseAdmin.from("analytics_events").insert({
      session_id: evt.session_id,
      event_type: evt.event_type,
      path: evt.path,
      referrer: evt.referrer ?? null,
      utm_source: evt.utm_source ?? null,
      utm_medium: evt.utm_medium ?? null,
      utm_campaign: evt.utm_campaign ?? null,
      target_type: evt.target_type ?? null,
      target_id: evt.target_id ?? null,
      label: evt.label ?? null,
      device: evt.device ?? "unknown",
      metadata: {
        ...(evt.metadata ?? {}),
        consent_granted: consentGranted,
        ...(geo ? { geo } : {}),
      },
    });

    return new NextResponse(null, { status: 204 });
  } catch {
    return new NextResponse(null, { status: 204 });
  }
}
