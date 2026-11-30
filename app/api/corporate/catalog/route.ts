import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

/**
 * Corporate-only product catalog.
 * Strictly excludes consumer categories: drinks/spirits, perfumes, flowers,
 * fruits. Only surfaces products that can be branded / bulk-ordered.
 */
const CORPORATE_CATEGORY_SLUGS = [
  "accessories",
  "apparel",
  "awards-trophies",
  "bags",
  "clocks",
  "drinkware",
  "gift-sets",
  "stationery-office",
  "tech-gadgets",
] as const;

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const category = searchParams.get("category") ?? "all";
  const search   = (searchParams.get("q") ?? "").trim();
  const page     = Math.max(1, Number(searchParams.get("page") ?? 1));
  const limit    = Math.min(48, Math.max(12, Number(searchParams.get("limit") ?? 24)));
  const from     = (page - 1) * limit;
  const to       = from + limit - 1;

  // Resolve the allowed category IDs
  let allowedCategoryIds: string[] = [];

  const slugsToFetch =
    category !== "all"
      ? CORPORATE_CATEGORY_SLUGS.filter(s => s === category)
      : [...CORPORATE_CATEGORY_SLUGS];

  if (slugsToFetch.length > 0) {
    const { data: cats } = await supabase
      .from("categories")
      .select("id")
      .in("slug", slugsToFetch);
    allowedCategoryIds = (cats ?? []).map(c => c.id);
  }

  if (allowedCategoryIds.length === 0) {
    return NextResponse.json({ products: [], total: 0, hasMore: false });
  }

  // Get product IDs in those categories
  const { data: pcRows } = await supabase
    .from("product_categories")
    .select("product_id")
    .in("category_id", allowedCategoryIds);

  const productIds = [...new Set((pcRows ?? []).map(r => r.product_id))];
  if (productIds.length === 0) {
    return NextResponse.json({ products: [], total: 0, hasMore: false });
  }

  // Build product query
  let q = supabase
    .from("products")
    .select(
      "id, name, slug, price, sale_price, image_url, in_stock, tags, sku, is_personalizable",
      { count: "exact" }
    )
    .in("id", productIds)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .range(from, to);

  if (search) {
    q = q.ilike("name", `%${search}%`);
  }

  const { data, count, error } = await q;

  if (error) {
    console.error("[corporate/catalog] query error:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    products: data ?? [],
    total:    count ?? 0,
    hasMore:  (count ?? 0) > to + 1,
    page,
  });
}
