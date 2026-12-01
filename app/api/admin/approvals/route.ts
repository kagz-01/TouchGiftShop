import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason === "unavailable" ? "Session check unavailable" : "Unauthorized" },
      { status: auth.reason === "unavailable" ? 503 : 401 }
    );
  }

  const [
    pendingOrdersRes,
    processingOrdersRes,
    pendingQuotesRes,
    pendingReviewsRes,
    outOfStockRes,
    auditRes,
  ] = await Promise.all([
    supabaseAdmin
      .from("orders")
      .select("id, status, recipient_name, total_amount, created_at, products(name)", { count: "exact" })
      .in("status", ["pending_payment", "processing", "wrapped"])
      .order("created_at", { ascending: false })
      .limit(8),
    supabaseAdmin
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("status", ["processing", "wrapped"]),
    supabaseAdmin
      .from("corporate_quote_requests")
      .select("id, company_name, product_name, quantity, status, reference, created_at", { count: "exact" })
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(8),
    supabaseAdmin
      .from("reviews")
      .select("id, reviewer_name, rating, title, created_at", { count: "exact" })
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(8),
    supabaseAdmin
      .from("products")
      .select("id, name, sku, stock_quantity", { count: "exact" })
      .eq("status", "published")
      .eq("in_stock", false)
      .limit(6),
    supabaseAdmin
      .from("admin_audit_logs")
      .select("id, action, entity_type, summary, created_at")
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  return NextResponse.json({
    counts: {
      ordersNeedingAction: pendingOrdersRes.count ?? 0,
      ordersReadyToFulfill: processingOrdersRes.count ?? 0,
      pendingQuotes: pendingQuotesRes.count ?? 0,
      pendingReviews: pendingReviewsRes.count ?? 0,
      outOfStock: outOfStockRes.count ?? 0,
    },
    queues: {
      orders: pendingOrdersRes.data ?? [],
      quotes: pendingQuotesRes.data ?? [],
      reviews: pendingReviewsRes.data ?? [],
      outOfStock: outOfStockRes.data ?? [],
    },
    auditLogs: auditRes.data ?? [],
  });
}
