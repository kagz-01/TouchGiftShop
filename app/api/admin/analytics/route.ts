import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";

type RangeKey = "24h" | "7d" | "30d" | "90d";

const RANGE_HOURS: Record<RangeKey, number> = {
  "24h": 24,
  "7d": 24 * 7,
  "30d": 24 * 30,
  "90d": 24 * 90,
};

function normalizeSource(referrer: string | null, utmSource: string | null): string {
  if (utmSource) return utmSource.toLowerCase();
  if (!referrer) return "Direct";
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    if (!host || host.includes("touchgiftshop.co.ke") || host === "localhost") {
      return "Internal / Direct";
    }
    return host;
  } catch {
    return "Direct";
  }
}

export async function GET(req: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason === "unavailable" ? "Session check unavailable" : "Unauthorized" },
      { status: auth.reason === "unavailable" ? 503 : 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const rawRange = searchParams.get("range") || "7d";
  const range: RangeKey = rawRange in RANGE_HOURS ? (rawRange as RangeKey) : "7d";

  const now = new Date();
  const since = new Date(now.getTime() - RANGE_HOURS[range] * 3600_000);
  const sinceIso = since.toISOString();

  // Parallel reads: telemetry events + orders inside range
  const [eventsRes, ordersRes] = await Promise.all([
    supabaseAdmin
      .from("analytics_events")
      .select(
        "session_id, event_type, path, referrer, utm_source, target_type, target_id, label, device, metadata, created_at"
      )
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: true })
      .limit(25000),
    supabaseAdmin
      .from("orders")
      .select("id, status, total_amount, created_at")
      .gte("created_at", sinceIso),
  ]);

  if (eventsRes.error) {
    return NextResponse.json({ error: eventsRes.error.message }, { status: 500 });
  }

  const events = eventsRes.data ?? [];
  const orders = ordersRes.data ?? [];

  const sessions = new Set<string>();
  let totalVisits = 0;
  let productViews = 0;
  let totalClickbacks = 0;
  let cartAdds = 0;
  let checkoutStarts = 0;
  let searches = 0;

  const clickbacksByType: Record<string, number> = {};
  const pathCounts: Record<string, number> = {};
  const sourceCounts: Record<string, number> = {};
  const searchCounts: Record<string, number> = {};
  const deviceCounts: Record<string, number> = { mobile: 0, tablet: 0, desktop: 0, unknown: 0 };
  const productInterest: Record<string, { views: number; clicks: number; label: string }> = {};

  // Build time buckets (hourly for 24h, daily otherwise)
  const isHourly = range === "24h";
  const bucketMap = new Map<
    string,
    { label: string; visits: number; clickbacks: number; productViews: number; orders: number; revenue: number }
  >();

  const formatBucketKey = (d: Date) => {
    if (isHourly) {
      return `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}-${d.getUTCHours()}`;
    }
    return d.toISOString().slice(0, 10);
  };

  const formatBucketLabel = (d: Date) => {
    if (isHourly) {
      return `${String(d.getHours()).padStart(2, "0")}:00`;
    }
    return d.toLocaleDateString("en-KE", { month: "short", day: "numeric" });
  };

  const steps = isHourly ? 24 : range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const stepMs = isHourly ? 3600_000 : 86400_000;
  for (let i = steps - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * stepMs);
    bucketMap.set(formatBucketKey(d), {
      label: formatBucketLabel(d),
      visits: 0,
      clickbacks: 0,
      productViews: 0,
      orders: 0,
      revenue: 0,
    });
  }

  const recentClickbacks: Array<{
    target_type: string | null;
    target_id: string | null;
    label: string | null;
    path: string;
    device: string;
    created_at: string;
  }> = [];

  interface SessionCartProduct {
    id: string;
    name: string;
    qty: number;
    price: number;
  }

  interface SessionGeoState {
    sessionId: string;
    lastSeenMs: number;
    lastSeenAt: string;
    lastPath: string;
    device: string;
    country: string | null;
    region: string | null;
    city: string | null;
    locationSource: "gps" | "geo_ip" | "none";
    consentGranted: boolean;
    cartProducts: Map<string, SessionCartProduct>;
    checkoutStarted: boolean;
    completed: boolean;
  }

  const sessionMap = new Map<string, SessionGeoState>();

  for (const ev of events) {
    sessions.add(ev.session_id);
    const evDate = new Date(ev.created_at);
    const evMs = evDate.getTime();
    const bucket = bucketMap.get(formatBucketKey(evDate));

    const meta = (ev.metadata && typeof ev.metadata === "object"
      ? ev.metadata
      : {}) as Record<string, unknown>;
    const geo = (meta.geo && typeof meta.geo === "object"
      ? meta.geo
      : null) as Record<string, unknown> | null;

    let sState = sessionMap.get(ev.session_id);
    if (!sState) {
      sState = {
        sessionId: ev.session_id,
        lastSeenMs: evMs,
        lastSeenAt: ev.created_at,
        lastPath: ev.path,
        device: ev.device || "unknown",
        country: null,
        region: null,
        city: null,
        locationSource: "none",
        consentGranted: false,
        cartProducts: new Map(),
        checkoutStarted: false,
        completed: false,
      };
      sessionMap.set(ev.session_id, sState);
    }

    if (evMs >= sState.lastSeenMs) {
      sState.lastSeenMs = evMs;
      sState.lastSeenAt = ev.created_at;
      sState.lastPath = ev.path;
      if (ev.device && ev.device !== "unknown") sState.device = ev.device;
    }

    if (meta.consent_granted === true || ev.target_type === "consent") {
      sState.consentGranted = true;
    }

    if (geo) {
      const src = geo.location_source === "gps" ? "gps" : geo.location_source === "geo_ip" ? "geo_ip" : "none";
      const geoCountry = typeof geo.country_code === "string" ? geo.country_code : null;
      const geoRegion = typeof geo.region === "string" ? geo.region : null;
      const geoCity = typeof geo.city === "string" ? geo.city : null;
      if (src === "gps" || sState.locationSource === "none") {
        if (src !== "none") sState.locationSource = src;
        if (geoCountry) sState.country = geoCountry;
        if (geoRegion) sState.region = geoRegion;
        if (geoCity) sState.city = geoCity;
      } else {
        if (!sState.country && geoCountry) sState.country = geoCountry;
        if (!sState.region && geoRegion) sState.region = geoRegion;
        if (!sState.city && geoCity) sState.city = geoCity;
      }
    }

    if (ev.event_type === "page_view") {
      totalVisits++;
      pathCounts[ev.path] = (pathCounts[ev.path] ?? 0) + 1;
      const src = normalizeSource(ev.referrer, ev.utm_source);
      sourceCounts[src] = (sourceCounts[src] ?? 0) + 1;
      deviceCounts[ev.device] = (deviceCounts[ev.device] ?? 0) + 1;
      if (bucket) bucket.visits++;
    } else if (ev.event_type === "product_view") {
      productViews++;
      if (bucket) bucket.productViews++;
      if (ev.target_id) {
        const cur = productInterest[ev.target_id] ?? { views: 0, clicks: 0, label: ev.label || ev.target_id };
        cur.views++;
        if (ev.label) cur.label = ev.label;
        productInterest[ev.target_id] = cur;
      }
    } else if (ev.event_type === "clickback") {
      if (ev.target_type === "checkout_complete") {
        sState.completed = true;
      }
      totalClickbacks++;
      const t = ev.target_type || "cta";
      clickbacksByType[t] = (clickbacksByType[t] ?? 0) + 1;
      if (bucket) bucket.clickbacks++;
      if (t === "product" && ev.target_id) {
        const cur = productInterest[ev.target_id] ?? { views: 0, clicks: 0, label: ev.label || ev.target_id };
        cur.clicks++;
        if (ev.label) cur.label = ev.label;
        productInterest[ev.target_id] = cur;
      }
      recentClickbacks.push({
        target_type: ev.target_type,
        target_id: ev.target_id,
        label: ev.label,
        path: ev.path,
        device: ev.device,
        created_at: ev.created_at,
      });
    } else if (ev.event_type === "cart_add") {
      cartAdds++;
      const prodKey = ev.target_id || ev.label || "gift-item";
      const qty = Number(meta.quantity) > 0 ? Number(meta.quantity) : 1;
      const price = Number(meta.price) >= 0 ? Number(meta.price) : 0;
      const existing = sState.cartProducts.get(prodKey);
      sState.cartProducts.set(prodKey, {
        id: prodKey,
        name: ev.label || existing?.name || "Gift item",
        qty: (existing?.qty ?? 0) + qty,
        price: price || existing?.price || 0,
      });
    } else if (ev.event_type === "checkout_start") {
      checkoutStarts++;
      sState.checkoutStarted = true;
    } else if (ev.event_type === "search" && ev.label) {
      searches++;
      const q = ev.label.toLowerCase();
      searchCounts[q] = (searchCounts[q] ?? 0) + 1;
    }
  }

  let rangeRevenue = 0;
  for (const ord of orders) {
    const amt = Number(ord.total_amount) || 0;
    if (ord.status !== "failed" && ord.status !== "cancelled" && ord.status !== "refunded") {
      rangeRevenue += amt;
    }
    const bucket = bucketMap.get(formatBucketKey(new Date(ord.created_at)));
    if (bucket) {
      bucket.orders++;
      if (ord.status !== "failed" && ord.status !== "cancelled" && ord.status !== "refunded") {
        bucket.revenue += amt;
      }
    }
  }

  // Enrich top products if UUIDs or slugs exist
  const sortedProducts = Object.entries(productInterest)
    .sort((a, b) => b[1].views + b[1].clicks - (a[1].views + a[1].clicks))
    .slice(0, 8);

  const uuidKeys = sortedProducts
    .map(([id]) => id)
    .filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(id));

  let productMeta = new Map<string, { name: string; image_url: string | null; price: number }>();
  if (uuidKeys.length > 0) {
    const { data: prodRows } = await supabaseAdmin
      .from("products")
      .select("id, name, image_url, price")
      .in("id", uuidKeys);
    for (const p of prodRows ?? []) {
      productMeta.set(p.id, { name: p.name, image_url: p.image_url, price: Number(p.price) || 0 });
    }
  }

  const topProducts = sortedProducts.map(([id, stat]) => {
    const meta = productMeta.get(id);
    return {
      id,
      name: meta?.name ?? stat.label,
      image_url: meta?.image_url ?? null,
      price: meta?.price ?? null,
      views: stat.views,
      clicks: stat.clicks,
    };
  });

  const uniqueVisitors = sessions.size;
  const conversionRate =
    uniqueVisitors > 0 ? Number(((orders.length / uniqueVisitors) * 100).toFixed(2)) : 0;

  // Live Active Shoppers (last 15 minutes), Visitor Geography & Abandoned Carts
  const liveCutoffMs = now.getTime() - 15 * 60_000;
  const countryCounts: Record<string, number> = {};
  const cityMap = new Map<string, { city: string; region: string | null; country: string | null; sessions: number }>();
  let gpsSessions = 0;
  let geoIpSessions = 0;
  let consentAcceptedSessions = 0;

  const activeVisitors: Array<{
    sessionId: string;
    city: string | null;
    region: string | null;
    country: string | null;
    locationSource: "gps" | "geo_ip" | "none";
    device: string;
    currentPath: string;
    lastSeenAt: string;
  }> = [];

  let cartSessionsCount = 0;
  let convertedSessionsCount = 0;
  let abandonedEstimatedValue = 0;
  const abandonedProductMap = new Map<string, { name: string; count: number; value: number }>();
  const recentAbandoned: Array<{
    sessionId: string;
    city: string | null;
    country: string | null;
    device: string;
    itemsCount: number;
    value: number;
    checkoutStarted: boolean;
    lastSeenAt: string;
  }> = [];

  for (const s of sessionMap.values()) {
    if (s.consentGranted) consentAcceptedSessions++;
    if (s.locationSource === "gps") gpsSessions++;
    else if (s.locationSource === "geo_ip") geoIpSessions++;

    if (s.country) {
      countryCounts[s.country] = (countryCounts[s.country] ?? 0) + 1;
    }
    if (s.city) {
      const cKey = `${s.city}|${s.country || ""}`;
      const cur = cityMap.get(cKey) ?? {
        city: s.city,
        region: s.region,
        country: s.country,
        sessions: 0,
      };
      cur.sessions++;
      cityMap.set(cKey, cur);
    }

    if (s.lastSeenMs >= liveCutoffMs) {
      activeVisitors.push({
        sessionId: s.sessionId.slice(0, 8),
        city: s.city,
        region: s.region,
        country: s.country,
        locationSource: s.locationSource,
        device: s.device,
        currentPath: s.lastPath,
        lastSeenAt: s.lastSeenAt,
      });
    }

    const hasCart = s.cartProducts.size > 0 || s.checkoutStarted;
    if (hasCart) {
      cartSessionsCount++;
      if (s.completed) {
        convertedSessionsCount++;
      } else if (s.lastSeenMs < liveCutoffMs || s.checkoutStarted) {
        let sessVal = 0;
        let sessItems = 0;
        for (const p of s.cartProducts.values()) {
          const lineVal = p.price * p.qty;
          sessVal += lineVal;
          sessItems += p.qty;
          const prevP = abandonedProductMap.get(p.id) ?? { name: p.name, count: 0, value: 0 };
          prevP.count += p.qty;
          prevP.value += lineVal;
          abandonedProductMap.set(p.id, prevP);
        }
        abandonedEstimatedValue += sessVal;
        recentAbandoned.push({
          sessionId: s.sessionId.slice(0, 8),
          city: s.city,
          country: s.country,
          device: s.device,
          itemsCount: sessItems,
          value: sessVal,
          checkoutStarted: s.checkoutStarted,
          lastSeenAt: s.lastSeenAt,
        });
      }
    }
  }

  activeVisitors.sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
  recentAbandoned.sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));

  const abandonedSessionsCount = recentAbandoned.length;
  const dropOffRate =
    cartSessionsCount > 0
      ? Math.round((abandonedSessionsCount / cartSessionsCount) * 100)
      : 0;

  return NextResponse.json({
    range,
    summary: {
      totalVisits,
      uniqueVisitors,
      totalClickbacks,
      productViews,
      cartAdds,
      checkoutStarts,
      searches,
      ordersCount: orders.length,
      revenue: rangeRevenue,
      conversionRate,
    },
    liveNow: {
      activeSessions: activeVisitors.length,
      activeVisitors: activeVisitors.slice(0, 10),
    },
    geography: {
      topCountries: Object.entries(countryCounts)
        .map(([country, count]) => ({ country, sessions: count }))
        .sort((a, b) => b.sessions - a.sessions)
        .slice(0, 8),
      topCities: Array.from(cityMap.values())
        .sort((a, b) => b.sessions - a.sessions)
        .slice(0, 8),
      gpsSessions,
      geoIpSessions,
      consentAcceptedSessions,
    },
    abandonedCarts: {
      abandonedSessionsCount,
      cartSessionsCount,
      convertedSessionsCount,
      dropOffRate,
      estimatedValue: abandonedEstimatedValue,
      topAbandonedProducts: Array.from(abandonedProductMap.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 6),
      recentAbandoned: recentAbandoned.slice(0, 8),
    },
    timeSeries: Array.from(bucketMap.values()),
    clickbacksByType: Object.entries(clickbacksByType)
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count),
    funnel: [
      { step: "Page Visits", count: totalVisits },
      { step: "Product Views", count: productViews },
      { step: "Add to Cart", count: cartAdds },
      { step: "Checkout Started", count: checkoutStarts },
      { step: "Orders Placed", count: orders.length },
    ],
    topProducts,
    topPaths: Object.entries(pathCounts)
      .map(([path, count]) => ({ path, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    topReferrers: Object.entries(sourceCounts)
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    topSearches: Object.entries(searchCounts)
      .map(([term, count]) => ({ term, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    devices: deviceCounts,
    recentClickbacks: recentClickbacks.slice(-12).reverse(),
  });
}
