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
        "session_id, event_type, path, referrer, utm_source, target_type, target_id, label, device, created_at"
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

  for (const ev of events) {
    sessions.add(ev.session_id);
    const evDate = new Date(ev.created_at);
    const bucket = bucketMap.get(formatBucketKey(evDate));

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
    } else if (ev.event_type === "checkout_start") {
      checkoutStarts++;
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
