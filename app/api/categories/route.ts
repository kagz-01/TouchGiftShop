import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSiteConfig } from "@/lib/site-config";

export const revalidate = 60;

type NavCategory = {
  id: string;
  name: string;
  slug: string;
  count: number;
  badge?: string | null;
  display_order?: number;
};

/**
 * Categories that currently have at least one product, with counts.
 * Respects both `categories.is_hidden` / `display_order` / `badge` and dynamic
 * overrides configured from `/admin/site` (`site_settings`).
 */
export async function GET() {
  const [{ data, error }, { config }] = await Promise.all([
    supabaseAdmin
      .from("categories")
      .select("id, name, slug, badge, is_hidden, display_order, product_categories(count)")
      .order("display_order", { ascending: true })
      .order("name", { ascending: true }),
    getSiteConfig(),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const suppress = new Set(config.suppressedCategorySlugs);
  const displayNames = config.categoryDisplayNames;

  const categories: NavCategory[] = ((data ?? []) as Array<{
    id: string;
    name: string;
    slug: string;
    badge?: string | null;
    is_hidden?: boolean | null;
    display_order?: number | null;
    product_categories?: Array<{ count: number }>;
  }>)
    .map((c) => ({
      id: c.id,
      name: displayNames[c.slug] ?? c.name,
      slug: c.slug,
      count: c.product_categories?.[0]?.count ?? 0,
      badge: c.badge ?? null,
      display_order: c.display_order ?? 100,
      is_hidden: Boolean(c.is_hidden),
    }))
    .filter((c) => c.count > 0 && !c.is_hidden && !suppress.has(c.slug))
    .map(({ is_hidden: _hidden, ...rest }) => rest);

  return NextResponse.json(
    { categories },
    {
      headers: {
        "cache-control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}
