import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export const revalidate = 300;

type NavCategory = {
  id: string;
  name: string;
  slug: string;
  count: number;
};

/**
 * Categories that currently have at least one product, with counts.
 *
 * Drives the shop chips and the MegaMenu "Collections" panel, so a newly
 * imported product line (apparel, flowers, ...) shows up in the nav without
 * a code change. Empty categories are omitted — clicking one would render an
 * empty grid.
 */
export async function GET() {
  const { data, error } = await supabaseAdmin
    .from("categories")
    .select("id, name, slug, product_categories(count)")
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  /**
   * Suppress legacy slugs that have been superseded:
   *  - "fruits-edibles" → products are now linked to "fruits"
   *  - "fruit-hampers"  → hampers go in gift-sets; fruits go in fruits
   *  - "hampers"        → superseded by gift-sets
   * Also normalise display names so the nav always shows the
   * brand-approved label regardless of what's in the DB name column.
   */
  const SUPPRESS = new Set([
    "fruits-edibles",
    "fruit-hampers",
    "hampers",
  ]);
  const DISPLAY_NAMES: Record<string, string> = {
    fruits: "Fresh Fruits",
    "gift-sets": "Gift Sets & Hampers",
    perfumes: "Luxury Fragrances",
    drinks: "Drinks & Spirits",
  };

  const categories: NavCategory[] = ((data ?? []) as Array<{
    id: string;
    name: string;
    slug: string;
    product_categories?: Array<{ count: number }>;
  }>)
    .map((c) => ({
      id: c.id,
      name: DISPLAY_NAMES[c.slug] ?? c.name,
      slug: c.slug,
      count: c.product_categories?.[0]?.count ?? 0,
    }))
    .filter((c) => c.count > 0 && !SUPPRESS.has(c.slug));

  return NextResponse.json(
    { categories },
    {
      headers: {
        "cache-control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    }
  );
}
