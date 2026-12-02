"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import AdminShell from "@/components/admin/AdminShell";
import {
  TrafficTrendChart,
  ConversionFunnel,
  type TimeSeriesPoint,
  type FunnelStep,
} from "@/components/admin/AnalyticsCharts";
import { formatKsh } from "@/lib/utils";
import {
  Eye,
  Users,
  MousePointerClick,
  TrendingUp,
  ShoppingCart,
  Banknote,
  RefreshCw,
  ArrowRight,
  MessageCircle,
  FileCheck2,
  MessageSquare,
  AlertTriangle,
  Smartphone,
  Monitor,
  Tablet,
  Search,
  Globe,
  Clock,
  Sliders,
  Plus,
  MapPin,
  Download,
  ShoppingBag,
} from "lucide-react";

type RangeKey = "24h" | "7d" | "30d" | "90d";

interface AnalyticsPayload {
  range: RangeKey;
  summary: {
    totalVisits: number;
    uniqueVisitors: number;
    totalClickbacks: number;
    productViews: number;
    cartAdds: number;
    checkoutStarts: number;
    searches: number;
    ordersCount: number;
    revenue: number;
    conversionRate: number;
  };
  liveNow?: {
    activeSessions: number;
    activeVisitors: Array<{
      sessionId: string;
      city: string | null;
      region: string | null;
      country: string | null;
      locationSource: "gps" | "geo_ip" | "none";
      device: string;
      currentPath: string;
      lastSeenAt: string;
    }>;
  };
  geography?: {
    topCountries: Array<{ country: string; sessions: number }>;
    topCities: Array<{ city: string; region: string | null; country: string | null; sessions: number }>;
    gpsSessions: number;
    geoIpSessions: number;
    consentAcceptedSessions: number;
  };
  abandonedCarts?: {
    abandonedSessionsCount: number;
    cartSessionsCount: number;
    convertedSessionsCount: number;
    dropOffRate: number;
    estimatedValue: number;
    topAbandonedProducts: Array<{ name: string; count: number; value: number }>;
    recentAbandoned: Array<{
      sessionId: string;
      city: string | null;
      country: string | null;
      device: string;
      itemsCount: number;
      value: number;
      checkoutStarted: boolean;
      lastSeenAt: string;
    }>;
  };
  timeSeries: TimeSeriesPoint[];
  clickbacksByType: Array<{ type: string; count: number }>;
  funnel: FunnelStep[];
  topProducts: Array<{
    id: string;
    name: string;
    image_url: string | null;
    price: number | null;
    views: number;
    clicks: number;
  }>;
  topPaths: Array<{ path: string; count: number }>;
  topReferrers: Array<{ source: string; count: number }>;
  topSearches: Array<{ term: string; count: number }>;
  devices: Record<string, number>;
  recentClickbacks: Array<{
    target_type: string | null;
    target_id: string | null;
    label: string | null;
    path: string;
    device: string;
    created_at: string;
  }>;
}

interface OrderStats {
  totalOrders: number;
  todayOrders: number;
  weekOrders: number;
  monthRevenue: number;
  statusCounts: Record<string, number>;
  activeRiders: number;
  pendingPinDrops: number;
}

interface ApprovalsPayload {
  counts: {
    ordersNeedingAction: number;
    ordersReadyToFulfill: number;
    pendingQuotes: number;
    pendingReviews: number;
    outOfStock: number;
  };
  queues: {
    orders: Array<{
      id: string;
      status: string;
      recipient_name: string;
      total_amount: number;
      created_at: string;
      products?: { name?: string } | null;
    }>;
    quotes: Array<{
      id: string;
      company_name: string;
      product_name: string;
      quantity: number;
      reference: string | null;
      created_at: string;
    }>;
    reviews: Array<{
      id: string;
      reviewer_name: string;
      rating: number;
      title: string | null;
      created_at: string;
    }>;
    outOfStock: Array<{ id: string; name: string; sku: string | null }>;
  };
  auditLogs: Array<{
    id: string;
    action: string;
    entity_type: string;
    summary: string;
    created_at: string;
  }>;
}

const CLICKBACK_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp Chat",
  product: "Product Clicks",
  category: "Category Links",
  banner: "Promo Banners",
  cta: "Primary CTAs",
  nav: "Header Navigation",
  external: "External Links",
  search: "Search Actions",
  consent: "Location & Consent",
  checkout_complete: "Completed Checkouts",
};

export default function AdminCommandHubPage() {
  const [range, setRange] = useState<RangeKey>("7d");
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [stats, setStats] = useState<OrderStats | null>(null);
  const [approvals, setApprovals] = useState<ApprovalsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async (selectedRange: RangeKey, silent = false) => {
    if (!silent) setLoading(true);
    setRefreshing(true);
    try {
      const [aRes, sRes, qRes] = await Promise.all([
        fetch(`/api/admin/analytics?range=${selectedRange}`),
        fetch("/api/admin/stats"),
        fetch("/api/admin/approvals"),
      ]);
      if (aRes.ok) setAnalytics(await aRes.json());
      if (sRes.ok) setStats(await sRes.json());
      if (qRes.ok) setApprovals(await qRes.json());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll(range);
  }, [range, loadAll]);

  useEffect(() => {
    if (typeof window === "undefined" || !("WebSocket" in window)) return;
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel("admin-command-hub")
        .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
          loadAll(range, true);
        })
        .subscribe();
    } catch {
      // ignore if realtime disabled
    }
    return () => {
      if (channel) {
        try {
          supabase.removeChannel(channel);
        } catch {}
      }
    };
  }, [range, loadAll]);

  const totalDevices = analytics
    ? Math.max(
        1,
        (analytics.devices.mobile || 0) +
          (analytics.devices.tablet || 0) +
          (analytics.devices.desktop || 0) +
          (analytics.devices.unknown || 0)
      )
    : 1;

  const handleExportCsv = () => {
    if (!analytics) return;
    const rows: string[][] = [
      ["Section", "Metric / Label", "Value", "Extra"],
      ["Summary", `Visits (${range})`, String(analytics.summary.totalVisits), ""],
      ["Summary", "Unique Shoppers", String(analytics.summary.uniqueVisitors), ""],
      ["Summary", "Clickbacks", String(analytics.summary.totalClickbacks), ""],
      ["Summary", "Conversion %", `${analytics.summary.conversionRate}%`, ""],
      ["Summary", `Orders (${range})`, String(analytics.summary.ordersCount), ""],
      ["Summary", `Revenue (${range})`, String(analytics.summary.revenue), "KES"],
      [
        "Abandoned Carts",
        "Abandoned Sessions",
        String(analytics.abandonedCarts?.abandonedSessionsCount ?? 0),
        `Est KES ${analytics.abandonedCarts?.estimatedValue ?? 0}`,
      ],
      ...(analytics.geography?.topCities ?? []).map((c) => [
        "Geography (City)",
        `${c.city}${c.country ? ` (${c.country})` : ""}`,
        String(c.sessions),
        c.region || "",
      ]),
      ...(analytics.topProducts ?? []).map((p) => [
        "Top Products",
        p.name,
        `${p.views} views`,
        `${p.clicks} clicks`,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `touchgift-telemetry-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell
      title="Command Hub"
      subtitle="Sales, live shoppers, visitor locations & store approvals"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/site"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-gray-800 hover:bg-stone-50 shadow-sm min-h-[38px] no-underline transition-colors"
          >
            <Sliders className="w-3.5 h-3.5 text-[#9B1B5A]" />
            <span>Storefront CMS</span>
          </Link>
          <Link
            href="/admin/products?new=1"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4A853] text-[#1A000A] text-xs font-bold hover:bg-[#C39742] shadow-sm min-h-[38px] no-underline transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Product</span>
          </Link>
        </div>
      }
    >
      {/* Dedicated Telemetry Filter & Utility Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 sm:mb-5">
        <div
          role="tablist"
          aria-label="Analytics timeframe"
          className="inline-flex items-center bg-white rounded-full p-1 border border-stone-200 shadow-xs"
        >
          {(["24h", "7d", "30d", "90d"] as RangeKey[]).map((r) => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={range === r}
              onClick={() => setRange(r)}
              className={`px-3 sm:px-3.5 py-1 rounded-full text-[11px] sm:text-xs font-bold transition-colors min-h-[30px] ${
                range === r
                  ? "bg-[#9B1B5A] text-white shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {r.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => loadAll(range, true)}
            aria-label="Refresh metrics"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-gray-700 hover:bg-stone-50 min-h-[34px] transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-[#9B1B5A]" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            disabled={!analytics}
            onClick={handleExportCsv}
            aria-label="Export telemetry CSV"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-gray-700 hover:bg-stone-50 disabled:opacity-50 min-h-[34px] transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#B8872A]" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {loading && !analytics ? (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5 sm:gap-4 mb-4 sm:mb-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl p-3 sm:p-4 h-22 sm:h-28 animate-pulse border border-stone-200" />
          ))}
        </div>
      ) : (
        <>
          {/* 0. Live Active Shoppers Pulse Bar */}
          <div className="mb-4 sm:mb-5 bg-[#1A000A] text-white rounded-2xl border border-[#9B1B5A]/40 px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
              </span>
              <span className="text-xs sm:text-sm font-bold">
                {analytics?.liveNow?.activeSessions ?? 0} Active Shopper
                {(analytics?.liveNow?.activeSessions ?? 0) === 1 ? "" : "s"} Right Now
              </span>
              <span className="text-[11px] text-white/60 hidden md:inline">
                (last 15 min · consented Geo-IP & GPS)
              </span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(analytics?.liveNow?.activeVisitors ?? []).slice(0, 5).map((v) => (
                <span
                  key={v.sessionId}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] text-white/90 whitespace-nowrap"
                >
                  <MapPin className="w-3 h-3 text-[#D4A853] shrink-0" />
                  <span>
                    {v.city || v.country || "Consented"} ·{" "}
                    <span className="text-white/60 font-mono">{v.currentPath.slice(0, 22)}</span>
                  </span>
                </span>
              ))}
              {!(analytics?.liveNow?.activeVisitors?.length) && (
                <span className="text-[11px] text-white/60">
                  Live city pings appear here as visitors accept tracking
                </span>
              )}
            </div>
          </div>

          {/* 1. Primary Telemetry + Business KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3.5 mb-4 sm:mb-6">
            <KpiCard
              icon={<Eye className="w-4 h-4 text-[#9B1B5A]" />}
              label={`Visits (${range})`}
              value={(analytics?.summary.totalVisits ?? 0).toLocaleString()}
              hint={`${analytics?.summary.productViews ?? 0} product views`}
            />
            <KpiCard
              icon={<Users className="w-4 h-4 text-emerald-700" />}
              label="Unique Shoppers"
              value={(analytics?.summary.uniqueVisitors ?? 0).toLocaleString()}
              hint={`${analytics?.summary.searches ?? 0} searches`}
            />
            <KpiCard
              icon={<MousePointerClick className="w-4 h-4 text-[#B8872A]" />}
              label="Clickbacks"
              value={(analytics?.summary.totalClickbacks ?? 0).toLocaleString()}
              hint={`${analytics?.summary.cartAdds ?? 0} cart adds`}
            />
            <KpiCard
              icon={<TrendingUp className="w-4 h-4 text-[#9B1B5A]" />}
              label="Conversion"
              value={`${analytics?.summary.conversionRate ?? 0}%`}
              hint={`${analytics?.summary.checkoutStarts ?? 0} checkouts`}
            />
            <KpiCard
              icon={<ShoppingCart className="w-4 h-4 text-blue-700" />}
              label={`Orders (${range})`}
              value={String(analytics?.summary.ordersCount ?? 0)}
              hint={`${stats?.todayOrders ?? 0} today · ${stats?.totalOrders ?? 0} all-time`}
            />
            <KpiCard
              icon={<Banknote className="w-4 h-4 text-emerald-700" />}
              label={`Revenue (${range})`}
              value={formatKsh(analytics?.summary.revenue ?? 0)}
              hint={`30d delivered: ${formatKsh(stats?.monthRevenue ?? 0)}`}
            />
          </div>

          {/* 2. Trend Chart + Needs Approval Triage Queue */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
            <div className="xl:col-span-2 bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#1A000A]">
                    Traffic, Clickbacks & Product Interest
                  </h2>
                  <p className="text-xs text-gray-500">
                    First-party storefront activity across desktop & mobile shoppers
                  </p>
                </div>
              </div>
              <TrafficTrendChart data={analytics?.timeSeries ?? []} />
            </div>

            {/* Action Queue (Hybrid Triage) */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display font-bold text-lg text-[#1A000A]">
                  Needs Approval & Action
                </h2>
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#9B1B5A]/10 text-[#9B1B5A]">
                  Live Queue
                </span>
              </div>

              <div className="space-y-2.5 flex-1">
                <ApprovalRow
                  href="/admin/orders"
                  icon={<ShoppingCart className="w-4 h-4 text-amber-700" />}
                  title="Orders Awaiting Fulfillment"
                  detail={`${approvals?.counts.ordersReadyToFulfill ?? 0} paid/wrapping · ${stats?.activeRiders ?? 0} out with riders`}
                  count={approvals?.counts.ordersNeedingAction ?? 0}
                  accent="amber"
                />
                <ApprovalRow
                  href="/admin/quotes"
                  icon={<FileCheck2 className="w-4 h-4 text-[#9B1B5A]" />}
                  title="Pending Corporate Quotes"
                  detail="Review quantities, set custom quotes & approve"
                  count={approvals?.counts.pendingQuotes ?? 0}
                  accent="brand"
                />
                <ApprovalRow
                  href="/admin/reviews"
                  icon={<MessageSquare className="w-4 h-4 text-emerald-700" />}
                  title="Reviews Moderation"
                  detail="Approve customer photos & ratings"
                  count={approvals?.counts.pendingReviews ?? 0}
                  accent="emerald"
                />
                <ApprovalRow
                  href="/admin/products?in_stock=false"
                  icon={<AlertTriangle className="w-4 h-4 text-red-700" />}
                  title="Published Out-of-Stock"
                  detail="Restock or hide from storefront"
                  count={approvals?.counts.outOfStock ?? 0}
                  accent="red"
                />
              </div>

              {/* Latest pending quote or order preview */}
              {approvals?.queues.quotes && approvals.queues.quotes.length > 0 && (
                <div className="mt-4 pt-3 border-t border-stone-100">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
                    Latest Corporate Quote
                  </p>
                  <Link
                    href="/admin/quotes"
                    className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[#FAF7F5] hover:bg-stone-100 transition-colors"
                  >
                    <span className="font-semibold text-gray-800 truncate">
                      {approvals.queues.quotes[0].company_name} · {approvals.queues.quotes[0].quantity}×{" "}
                      {approvals.queues.quotes[0].product_name}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#9B1B5A] shrink-0" />
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* 3. Funnel + Clickbacks + Top Products */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
            {/* Conversion Funnel */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
              <h2 className="font-display font-bold text-lg text-[#1A000A] mb-1">
                Shopping Funnel
              </h2>
              <p className="text-xs text-gray-500 mb-4">
                How visitors convert from landing to completed gift order
              </p>
              <ConversionFunnel steps={analytics?.funnel ?? []} />
            </div>

            {/* Clickbacks by Channel + Live Clickbacks */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#1A000A]">
                    Clickbacks & Outbound Intent
                  </h2>
                  <p className="text-xs text-gray-500">WhatsApp, Category, Product & CTA clicks</p>
                </div>
                <MessageCircle className="w-4 h-4 text-emerald-600" />
              </div>

              {analytics?.clickbacksByType.length ? (
                <div className="space-y-2 mb-4">
                  {analytics.clickbacksByType.map((c) => {
                    const maxCb = Math.max(1, analytics.clickbacksByType[0]?.count ?? 1);
                    return (
                      <div key={c.type} className="flex items-center gap-3 text-xs">
                        <span className="w-32 truncate font-medium text-gray-700">
                          {CLICKBACK_LABELS[c.type] ?? c.type}
                        </span>
                        <div className="flex-1 h-2 bg-stone-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#9B1B5A] rounded-full"
                            style={{ width: `${Math.round((c.count / maxCb) * 100)}%` }}
                          />
                        </div>
                        <span className="w-10 text-right font-bold text-gray-900">{c.count}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-gray-400 py-4">
                  No clickbacks recorded in this window yet.
                </p>
              )}

              {analytics?.recentClickbacks.length ? (
                <div className="border-t border-stone-100 pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
                    Recent Clickbacks
                  </p>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {analytics.recentClickbacks.slice(0, 6).map((cb, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs text-gray-600">
                        <span className="truncate max-w-[210px]">
                          <span className="font-semibold text-[#9B1B5A] mr-1">
                            [{cb.target_type || "cta"}]
                          </span>
                          {cb.label || cb.path}
                        </span>
                        <span className="text-[11px] text-gray-400 shrink-0">
                          {new Date(cb.created_at).toLocaleTimeString("en-KE", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Top Viewed / Clicked Products */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#1A000A]">
                    Top Products by Interest
                  </h2>
                  <p className="text-xs text-gray-500">Product views & card clickbacks</p>
                </div>
                <Link href="/admin/products" className="text-xs font-semibold text-[#9B1B5A] hover:underline">
                  Manage →
                </Link>
              </div>

              {analytics?.topProducts.length ? (
                <div className="space-y-2.5">
                  {analytics.topProducts.slice(0, 6).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-3 p-2 rounded-xl bg-[#FAF7F5] border border-stone-100"
                    >
                      <div className="w-10 h-10 rounded-lg bg-white border border-stone-200 overflow-hidden shrink-0 flex items-center justify-center">
                        {p.image_url ? (
                          <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs text-gray-300">TG</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-gray-900 truncate">{p.name}</p>
                        <p className="text-[11px] text-gray-500">
                          {p.price ? formatKsh(p.price) : "Product page"}
                        </p>
                      </div>
                      <div className="text-right shrink-0 text-[11px]">
                        <p className="font-bold text-[#1A000A]">{p.views} views</p>
                        <p className="text-[#B8872A] font-medium">{p.clicks} clicks</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400 py-6">
                  Product views & clicks will rank here automatically as shoppers browse.
                </p>
              )}
            </div>
          </div>

          {/* 3.5 Visitor Geography + Abandoned Carts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Visitor Geography & Location Consent */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#9B1B5A]" />
                  <div>
                    <h2 className="font-display font-bold text-base text-[#1A000A]">
                      Visitor Geography & Location Consent
                    </h2>
                    <p className="text-xs text-gray-500">
                      Edge Geo-IP regions + optional GPS neighborhood detections
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {analytics?.geography?.consentAcceptedSessions ?? 0} Consented
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#D4A853]/15 text-[#1A000A] border border-[#D4A853]/40">
                    {analytics?.geography?.gpsSessions ?? 0} GPS
                  </span>
                </div>
              </div>

              {(analytics?.geography?.topCities.length || analytics?.geography?.topCountries.length) ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-gray-400 font-bold mb-2">
                      Top Cities / Towns
                    </p>
                    <div className="space-y-2">
                      {(analytics?.geography?.topCities ?? []).map((c) => (
                        <div
                          key={`${c.city}-${c.country}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F5] border border-stone-200/80"
                        >
                          <span className="font-semibold text-[#1A000A] truncate">
                            {c.city}
                            {c.country ? (
                              <span className="text-gray-400 font-normal"> · {c.country}</span>
                            ) : null}
                          </span>
                          <span className="font-bold text-[#9B1B5A] shrink-0">
                            {c.sessions}
                          </span>
                        </div>
                      ))}
                      {!analytics?.geography?.topCities.length && (
                        <p className="text-gray-400">Waiting for edge city headers…</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-gray-400 font-bold mb-2">
                      Countries & Diaspora Reach
                    </p>
                    <div className="space-y-2">
                      {(analytics?.geography?.topCountries ?? []).map((c) => (
                        <div
                          key={c.country}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F5] border border-stone-200/80"
                        >
                          <span className="font-semibold text-[#1A000A]">{c.country}</span>
                          <span className="font-bold text-gray-900">{c.sessions} sessions</span>
                        </div>
                      ))}
                      {!analytics?.geography?.topCountries.length && (
                        <p className="text-gray-400">Country breakdown populates in production.</p>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-4 text-xs text-gray-500 leading-relaxed">
                  Visitor countries, cities (e.g., Nairobi, Mombasa, Diaspora), and opt-in GPS zones appear here automatically as shoppers click <strong>Accept</strong> on the storefront privacy toast.
                </div>
              )}
            </div>

            {/* Abandoned Carts & Checkout Drop-Off */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#B8872A]" />
                  <div>
                    <h2 className="font-display font-bold text-base text-[#1A000A]">
                      Abandoned Carts & Checkout Drop-off
                    </h2>
                    <p className="text-xs text-gray-500">
                      Shoppers who added gifts or reached checkout without completing payment
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                  {analytics?.abandonedCarts?.dropOffRate ?? 0}% drop-off
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 mb-4">
                <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-3">
                  <p className="text-[11px] text-gray-500 font-medium">Abandoned</p>
                  <p className="font-display text-lg font-bold text-[#1A000A]">
                    {analytics?.abandonedCarts?.abandonedSessionsCount ?? 0}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-3">
                  <p className="text-[11px] text-gray-500 font-medium">Est. At Risk</p>
                  <p className="font-display text-lg font-bold text-[#9B1B5A] truncate">
                    {formatKsh(analytics?.abandonedCarts?.estimatedValue ?? 0)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-3">
                  <p className="text-[11px] text-gray-500 font-medium">Completed</p>
                  <p className="font-display text-lg font-bold text-emerald-700">
                    {analytics?.abandonedCarts?.convertedSessionsCount ?? 0}
                  </p>
                </div>
              </div>

              {(analytics?.abandonedCarts?.topAbandonedProducts.length ?? 0) > 0 ? (
                <div className="space-y-2 text-xs">
                  <p className="text-[11px] uppercase tracking-wider text-gray-400 font-bold">
                    Most Frequently Left in Cart
                  </p>
                  {(analytics?.abandonedCarts?.topAbandonedProducts ?? []).slice(0, 4).map((p) => (
                    <div
                      key={p.name}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-50 border border-stone-200/70"
                    >
                      <span className="truncate font-medium text-gray-800">{p.name}</span>
                      <span className="shrink-0 font-bold text-[#1A000A]">
                        {p.count}x · {formatKsh(p.value)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl bg-[#FAF7F5] border border-stone-200 p-4 text-xs text-gray-500">
                  No abandoned carts flagged in this window yet — cart adds without completed orders appear here after 15 minutes.
                </div>
              )}
            </div>
          </div>

          {/* 4. Top Paths, Referrers, Search Terms, Devices & Audit Log */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {/* Top Pages */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <Globe className="w-4 h-4 text-[#9B1B5A]" />
                <h3 className="font-bold text-sm text-[#1A000A]">Top Visited Pages</h3>
              </div>
              <div className="space-y-2 text-xs">
                {(analytics?.topPaths ?? []).map((p) => (
                  <div key={p.path} className="flex items-center justify-between gap-2">
                    <span className="truncate text-gray-700 font-mono text-[11px]">{p.path}</span>
                    <span className="font-bold text-gray-900 shrink-0">{p.count}</span>
                  </div>
                ))}
                {!analytics?.topPaths.length && (
                  <p className="text-gray-400">Waiting for page visits…</p>
                )}
              </div>
            </div>

            {/* Referrers & Search Terms */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <Search className="w-4 h-4 text-[#B8872A]" />
                <h3 className="font-bold text-sm text-[#1A000A]">Sources & Searches</h3>
              </div>
              <p className="text-[11px] uppercase tracking-wider text-gray-400 font-bold mb-1.5">
                Traffic Referrers
              </p>
              <div className="space-y-1.5 text-xs mb-4">
                {(analytics?.topReferrers ?? []).slice(0, 4).map((r) => (
                  <div key={r.source} className="flex items-center justify-between">
                    <span className="truncate text-gray-700">{r.source}</span>
                    <span className="font-bold text-gray-900">{r.count}</span>
                  </div>
                ))}
                {!analytics?.topReferrers.length && <p className="text-gray-400">No referrer data yet</p>}
              </div>

              <p className="text-[11px] uppercase tracking-wider text-gray-400 font-bold mb-1.5">
                Top Searches
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(analytics?.topSearches ?? []).slice(0, 6).map((s) => (
                  <span
                    key={s.term}
                    className="px-2 py-0.5 rounded-full bg-stone-100 text-gray-700 text-[11px] font-medium"
                  >
                    {s.term} ({s.count})
                  </span>
                ))}
                {!analytics?.topSearches.length && (
                  <span className="text-xs text-gray-400">No search queries recorded yet</span>
                )}
              </div>
            </div>

            {/* Devices Breakdown */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <Smartphone className="w-4 h-4 text-[#9B1B5A]" />
                <h3 className="font-bold text-sm text-[#1A000A]">Shopper Devices</h3>
              </div>
              <div className="space-y-3 text-xs">
                {[
                  { key: "mobile", label: "Mobile Phones", icon: <Smartphone className="w-3.5 h-3.5" /> },
                  { key: "desktop", label: "Desktop / Laptop", icon: <Monitor className="w-3.5 h-3.5" /> },
                  { key: "tablet", label: "Tablets", icon: <Tablet className="w-3.5 h-3.5" /> },
                ].map((d) => {
                  const val = analytics?.devices?.[d.key] ?? 0;
                  const pct = Math.round((val / totalDevices) * 100);
                  return (
                    <div key={d.key}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="flex items-center gap-1.5 font-medium text-gray-700">
                          {d.icon}
                          {d.label}
                        </span>
                        <span className="font-bold text-gray-900">
                          {val} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
                        <div className="h-full bg-[#1A000A] rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Admin Activity Log */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <Clock className="w-4 h-4 text-emerald-700" />
                <h3 className="font-bold text-sm text-[#1A000A]">Recent Admin Changes</h3>
              </div>
              <div className="space-y-2.5 text-xs max-h-48 overflow-y-auto pr-1">
                {(approvals?.auditLogs ?? []).slice(0, 6).map((log) => (
                  <div key={log.id} className="border-l-2 border-[#D4A853] pl-2.5">
                    <p className="font-medium text-gray-800 leading-snug">{log.summary}</p>
                    <p className="text-[11px] text-gray-400">
                      {new Date(log.created_at).toLocaleString("en-KE", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                ))}
                {!approvals?.auditLogs.length && (
                  <p className="text-gray-400">Admin edits to site, categories, and media will log here.</p>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </AdminShell>
  );
}

function KpiCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-3 sm:p-4 shadow-sm">
      <div className="flex items-center justify-between gap-1.5 mb-1.5 sm:mb-2">
        <span className="text-[11px] sm:text-xs font-medium text-gray-500 truncate">{label}</span>
        <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#FAF7F5] border border-stone-200 flex items-center justify-center shrink-0">
          {icon}
        </span>
      </div>
      <p className="text-lg sm:text-2xl font-bold text-[#1A000A] tracking-tight leading-tight">{value}</p>
      <p className="text-[10px] sm:text-[11px] text-gray-400 mt-1 truncate">{hint}</p>
    </div>
  );
}

function ApprovalRow({
  href,
  icon,
  title,
  detail,
  count,
  accent,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  detail: string;
  count: number;
  accent: "amber" | "brand" | "emerald" | "red";
}) {
  const pill =
    accent === "amber"
      ? "bg-amber-100 text-amber-800"
      : accent === "brand"
      ? "bg-[#9B1B5A]/15 text-[#9B1B5A]"
      : accent === "emerald"
      ? "bg-emerald-100 text-emerald-800"
      : "bg-red-100 text-red-700";

  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-2.5 p-2.5 sm:p-3 rounded-xl border border-stone-100 bg-[#FAF7F5] hover:border-[#9B1B5A]/30 hover:bg-white transition-all group no-underline"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-9 h-9 rounded-xl bg-white border border-stone-200 flex items-center justify-center shrink-0">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold text-gray-900 group-hover:text-[#9B1B5A] truncate">
            {title}
          </p>
          <p className="text-[11px] text-gray-500 truncate">{detail}</p>
        </div>
      </div>
      <span className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${pill}`}>
        {count}
      </span>
    </Link>
  );
}
