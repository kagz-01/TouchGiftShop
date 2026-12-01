import { Suspense } from "react";
import Link from "next/link";
import { ShoppingBag, Target } from "lucide-react";
import type { Metadata } from "next";
import {
  HeroCinematic,
  ProblemSection,
  SolutionSection,
  SocialProof,
} from "@/components/home/StorytellingHome";
import FeaturedRow from "@/components/home/FeaturedRow";
import VerticalProductColumns from "@/components/home/VerticalProductColumns";
import CategoryRail from "@/components/home/CategoryRail";
import SuperpowersStrip from "@/components/home/SuperpowersStrip";
import PoolGiftShowcase from "@/components/home/PoolGiftShowcase";
import VisitUs from "@/components/home/VisitUs";
import SmartReorderBanner from "@/components/discovery/SmartReorderBanner";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { MobileGiftRail, QuickGiftFAB } from "@/components/home/MobileGiftRail";
import { createClient } from "@supabase/supabase-js";
import type { Product } from "@/lib/types";
import { optimizeProductImagesList, optimizeImageUrl } from "@/lib/image-url";
import { formatKsh } from "@/lib/utils";
import { getSiteConfig } from "@/lib/site-config";
import AuthErrorRedirect from "@/components/auth/AuthErrorRedirect";

/**
 * The homepage is prerendered — without this it is frozen at build time and
 * keeps showing products that have since been deleted from the catalog.
 * 60s keeps the edge copy fresh while still absorbing bursts of traffic.
 */
export const revalidate = 60;

/**
 * Homepage SEO metadata.
 * Strategy: title = Kenya (broad reach) + description anchors Nairobi (high-intent local).
 * Covers: "gift delivery Kenya", "gifts in Nairobi", "same-day gift delivery Nairobi",
 *         "gift hampers Kenya", "birthday gifts Nairobi", "corporate gifts Kenya".
 */
export const metadata: Metadata = {
  title: "TouchGift — Kenya's Premium Gift Delivery | Same-Day Nairobi",
  description:
    "Order curated gifts, hampers & perfumes online. Same-day delivery in Nairobi, next-day across Kenya. Free gift wrapping, corporate gifting & group orders. Trusted by 5,000+ happy recipients.",
  openGraph: {
    title: "TouchGift — Kenya's Premium Gift Delivery",
    description:
      "Curated gifts & hampers delivered same-day in Nairobi and nationwide across Kenya. Beautiful wrapping included. Order in minutes.",
    images: [{ url: "/logo/logo.webp", width: 1200, height: 630, alt: "TouchGift — Gift Delivery Kenya" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "TouchGift — Kenya's Premium Gift Delivery",
    description:
      "Same-day gift delivery in Nairobi, next-day across Kenya. Beautiful wrapping. Group gifting. Corporate orders.",
    images: ["/logo/logo.webp"],
  },
  keywords: [
    "gift delivery Kenya",
    "gifts in Nairobi",
    "same-day gift delivery Nairobi",
    "gift hampers Kenya",
    "birthday gifts Nairobi",
    "anniversary gifts Kenya",
    "corporate gifts Nairobi",
    "perfume gifts Kenya",
    "gift shop Nairobi",
    "online gift shop Kenya",
    "group gifting Kenya",
    "gift wrapping Nairobi",
  ],
};

/**
 * Interleaves N arrays round-robin so each vertical column shows a true mix of
 * categories rather than a single-category silo.
 * e.g. interleave([A1,A2], [B1,B2], [C1]) → [A1, B1, C1, A2, B2]
 */
function interleave<T>(...arrays: T[][]): T[] {
  const result: T[] = [];
  const max = Math.max(...arrays.map((a) => a.length));
  for (let i = 0; i < max; i++) {
    for (const arr of arrays) {
      if (i < arr.length) result.push(arr[i]);
    }
  }
  return result;
}

async function getByCategory(categorySlug: string, limit = 10): Promise<Product[]> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
  const { data } = await supabase
    .from("products")
    .select("*, product_categories!inner(categories!inner(slug))")
    .eq("in_stock", true)
    .eq("product_categories.categories.slug", categorySlug)
    .limit(limit);
  return optimizeProductImagesList((data ?? []) as unknown as Product[]) ?? [];
}
type CorpRow = {
  id: string;
  name: string;
  price: number;
  image_url: string | null;
  product_categories: { categories: { slug: string } | null }[];
};

export type CorporateShot = {
  id: string;
  label: string;
  price: number;
  image: string;
  t: "corporate" | "bulk" | "solo";
};

/** Picks six real, in-stock products and tags each to a corporate route, so the
 *  intro shows actual catalogue photography instead of stock imagery.
 *
 *  A product can sit in more than one of these categories — "Verdant Eco Pen
 *  Ensemble" is both a gift set and stationery — so taking each category
 *  independently rendered the same product twice under two different labels.
 *  Claim ids as they are used and top back up to six, since skipping a
 *  duplicate would otherwise leave a column short. */
function buildCorporateShots(rows: CorpRow[]): CorporateShot[] {
  const slugs = (r: CorpRow) =>
    (r.product_categories ?? []).map((c) => c.categories?.slug).filter(Boolean) as string[];
  const usable = rows.filter((r) => r.image_url);

  const claimed = new Set<string>();
  const out: CorporateShot[] = [];

  const claim = (r: CorpRow, t: CorporateShot["t"]): boolean => {
    if (claimed.has(r.id)) return false;
    claimed.add(r.id);
    out.push({
      id: r.id,
      label: r.name,
      price: r.price,
      image: optimizeImageUrl(r.image_url, 560) ?? "",
      t,
    });
    return true;
  };

  const plan: Array<[string, CorporateShot["t"], number]> = [
    ["gift-sets", "corporate", 2],
    ["drinkware", "bulk", 2],
    ["awards-trophies", "solo", 1],
    ["stationery-office", "solo", 1],
  ];

  for (const [slug, t, n] of plan) {
    let added = 0;
    for (const r of usable) {
      if (added >= n) break;
      if (!slugs(r).includes(slug)) continue;
      if (claim(r, t)) added++;
    }
  }

  // Backfill to six so both marquee columns stay full. Route the filler by
  // category so the tab highlighting still means something.
  const routeFor = (r: CorpRow): CorporateShot["t"] => {
    const s = slugs(r);
    if (s.includes("drinkware")) return "bulk";
    if (s.includes("awards-trophies") || s.includes("stationery-office")) return "solo";
    return "corporate";
  };
  for (const r of usable) {
    if (out.length >= 6) break;
    claim(r, routeFor(r));
  }

  return out;
}

type CategoryTile = {
  slug: string;
  name: string;
  count: number;
  heroImage: string | null;
  heroName: string;
  badge?: string;
  is18Plus?: boolean;
};

/**
 * Rebalanced category showcase:
 * Instead of flooding the rail with 12 distinct alcohol SKU sub-tiles,
 * this highlights TouchGift's primary luxury gifting catalog (hampers, fragrances,
 * executive accessories, tech) and cleanly groups adult beverages under a single
 * "Fine Wines & Spirits (18+)" showcase, plus an "Alcohol-Free & Syrups" option.
 */
async function getCategoryTiles(): Promise<CategoryTile[]> {
  const wanted = [
    "fruits",
    "gift-sets",
    "perfumes",
    "stationery-office",
    "drinkware",
    "accessories",
    "awards-trophies",
    "bags",
    "tech-gadgets",
    "clocks",
    "drinks",
  ];

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data } = await supabase
    .from("products")
    .select("name, price, image_url, sku, product_categories!inner(categories!inner(slug,name))")
    .eq("in_stock", true)
    .in("product_categories.categories.slug", wanted);

  type Row = {
    name: string;
    price: number;
    image_url: string | null;
    sku: string | null;
    product_categories: { categories: { slug: string; name: string } | null }[];
  };

  const byslug = new Map<string, { name: string; rows: Row[] }>();
  for (const row of ((data ?? []) as unknown as Row[]) ?? []) {
    for (const link of row.product_categories ?? []) {
      const cat = link.categories;
      if (!cat || !wanted.includes(cat.slug)) continue;
      const entry = byslug.get(cat.slug) ?? { name: cat.name, rows: [] };
      entry.rows.push(row);
      byslug.set(cat.slug, entry);
    }
  }

  const categoryMeta: Record<string, { displayName: string; badge?: string }> = {
    "fruits": { displayName: "Fresh Fruits", badge: "New 🍎" },
    "gift-sets": { displayName: "Gift Sets & Hampers", badge: "Curated" },
    "perfumes": { displayName: "Designer Fragrances", badge: "Authentic" },
    "stationery-office": { displayName: "Stationery & Office", badge: "Corporate" },
    "drinkware": { displayName: "Drinkware & Tumblers" },
    "accessories": { displayName: "Luxury Accessories" },
    "awards-trophies": { displayName: "Awards & Trophies" },
    "bags": { displayName: "Bags & Leather" },
    "tech-gadgets": { displayName: "Smart Tech & Gadgets" },
    "clocks": { displayName: "Clocks & Timepieces" },
  };

  // ── General category tiles ──────────────────────────────────────────
  const generalTiles = wanted
    .filter((slug) => slug !== "drinks")
    .map((slug) => {
      const entry = byslug.get(slug);
      if (!entry?.rows.length) return null;
      const hero = entry.rows.reduce((best, r) =>
        r.price > best.price ? r : best
      );
      const meta = categoryMeta[slug];
      return {
        slug,
        name: meta?.displayName ?? entry.name,
        count: entry.rows.length,
        heroImage: optimizeImageUrl(hero.image_url, 560) ?? null,
        heroName: hero.name,
        badge: meta?.badge,
        href: `/shop?category=${slug}`,
      };
    })
    .filter(Boolean) as (CategoryTile & { href: string; badge?: string; is18Plus?: boolean })[];

  // ── Drinks: Rebalanced into Fine Wines & Spirits (18+) and Non-Alcoholic ──
  const drinkRows = (byslug.get("drinks")?.rows ?? []) as Row[];
  const nalRows = drinkRows.filter((r) => (r.sku ?? "").toUpperCase().startsWith("NAL"));
  const alcoholRows = drinkRows.filter((r) => !(r.sku ?? "").toUpperCase().startsWith("NAL"));

  const drinkTiles: (CategoryTile & { href: string; badge?: string; is18Plus?: boolean })[] = [];

  if (alcoholRows.length > 0) {
    const heroAlcohol = alcoholRows.reduce((best, r) => (r.price > best.price ? r : best));
    drinkTiles.push({
      slug: "drinks",
      name: "Fine Wines & Spirits",
      count: alcoholRows.length,
      heroImage: optimizeImageUrl(heroAlcohol.image_url, 560) ?? null,
      heroName: heroAlcohol.name,
      is18Plus: true,
      href: "/shop?category=drinks",
    });
  }

  if (nalRows.length > 0) {
    const heroNal = nalRows.reduce((best, r) => (r.price > best.price ? r : best));
    drinkTiles.push({
      slug: "drinks-nal",
      name: "Non-Alcoholic & Syrups",
      count: nalRows.length,
      heroImage: optimizeImageUrl(heroNal.image_url, 560) ?? null,
      heroName: heroNal.name,
      badge: "Alcohol-Free",
      href: "/shop?category=drinks&subcat=Non-Alcoholic",
    });
  }

  return [...generalTiles, ...drinkTiles];
}


async function getFeaturedProducts() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const [trending, lastMinute, perfume, giftSets, fruits, corporateShots, perfumeStats, categoryTiles] =
    await Promise.all([
      supabase
        .from("products")
        .select("*")
        .eq("in_stock", true)
        .order("created_at", { ascending: false })
        .limit(10)
        .then((r) => (r.data ?? []) as Product[]),

      // "Last Minute" reads as "the most gift you can get inside the budget,
      // today" — so rank by value, not by cheapest-first.
      supabase
        .from("products")
        .select("*")
        .eq("in_stock", true)
        .lte("price", 3000)
        .order("price", { ascending: false })
        .limit(10)
        .then((r) => (r.data ?? []) as Product[]),

      // Perfumes are 51% of the in-stock catalogue, so they get a column in the
      // first product moment under the hero rather than a slot further down.
      getByCategory("perfumes", 10),
      getByCategory("gift-sets", 10),
      getByCategory("fruits", 10),

      // Count + price floor drive the sub-headline, so the copy can't go stale
      // when stock or pricing changes.
      // Real stock for the corporate intro instead of stock photography:
      // hampers (team), drinkware (bulk), awards + stationery (branded solo).
      supabase
        .from("products")
        .select("id,name,price,image_url,product_categories!inner(categories!inner(slug))")
        .eq("in_stock", true)
        .in("product_categories.categories.slug", [
          "gift-sets", "drinkware", "stationery-office", "awards-trophies",
        ])
        .then((r) => buildCorporateShots(((r.data ?? []) as unknown as CorpRow[]) ?? [])),

      supabase
        .from("products")
        .select("price, product_categories!inner(categories!inner(slug))")
        .eq("in_stock", true)
        .eq("product_categories.categories.slug", "perfumes")
        .then((r) => {
          const prices = ((r.data ?? []) as unknown as { price: number }[]).map((p) => p.price);
          return {
            count: prices.length,
            from: prices.length ? Math.min(...prices) : 0,
          };
        }),

      getCategoryTiles(),
    ]);

  [trending, lastMinute, perfume, giftSets, fruits].forEach((list) =>
    optimizeProductImagesList(list)
  );

  return { trending, lastMinute, perfume, giftSets, fruits, corporateShots, perfumeStats, categoryTiles };
}

export default async function HomePage() {
  const [
    { trending, lastMinute, perfume, giftSets, fruits, corporateShots, perfumeStats, categoryTiles },
    { config: siteConfig },
  ] = await Promise.all([getFeaturedProducts(), getSiteConfig()]);
  const hp = siteConfig.homepage;

  return (
    <div className="overflow-x-hidden">
      {/* Catch Supabase auth errors that land on the homepage (e.g. expired magic links) */}
      <Suspense fallback={null}>
        <AuthErrorRedirect />
      </Suspense>

      {/* ═══════════════════════════════════════════
          CHAPTER 1: The Emotional Hook
          Mood-based entry + Same-day dispatch & fee transparency
          ═══════════════════════════════════════════ */}
      <HeroCinematic />

      {/* Scroll sentinel — QuickGiftFAB watches this to know when hero has left viewport */}
      <div id="hero-sentinel" aria-hidden="true" />

      {/* ═══════════════════════════════════════════
          MOBILE ONLY: Instant Gift Entry Rail (Hick's Law — 6 curated pathways)
          Replaces the need to scroll through 9 storytelling chapters on small screens.
          Desktop sees the full sequential narrative as-is.
          ═══════════════════════════════════════════ */}
      <MobileGiftRail />

      {/* Floating "Find a Gift" FAB — appears after hero leaves mobile viewport */}
      <QuickGiftFAB sentinelId="hero-sentinel" />

      {/* ═══════════════════════════════════════════
          CHAPTER 2: Immediate Discovery (desktop only — mobile uses MobileGiftRail above)
          Answers the hero prompt with live stock ready to send
          Trending ↓  |  Under Budget Mix ↑  |  Gifting Edit ↓
          ═══════════════════════════════════════════ */}
      <div className="hidden md:block">
        <VerticalProductColumns
          sectionEyebrow="You picked a mood"
          sectionTitle="We already did the work."
          sectionSub="Live stock, ready to send. Same-day across Nairobi."
          columns={[
            {
              // Col 1: Pure recency — latest additions across every category.
              title: "Trending Now",
              viewAllHref: "/shop",
              products: trending,
              direction: "down",
              speed: 60,
            },
            {
              // Col 2: Budget-smart mix — interleave last-minute deals with
              // fresh fruits so it's never "just liquor or just scent".
              title: "Under KES 3,000",
              viewAllHref: "/shop?budget=under-5k",
              products: interleave(
                lastMinute.slice(0, 5),
                fruits.slice(0, 3),
                perfume.filter((p) => p.price <= 3000).slice(0, 2)
              ).slice(0, 10),
              direction: "up",
              speed: 55,
            },
            {
              // Col 3: Curated editor's mix — fruits, scents, gift sets cycling
              // so the scroll never reads as a single-department aisle.
              title: "Gifting Edit",
              viewAllHref: "/shop",
              products: interleave(
                fruits.slice(0, 4),
                perfume.slice(0, 4),
                giftSets.slice(0, 4)
              ).slice(0, 12),
              direction: "down",
              speed: 65,
            },
          ]}
          height={520}
        />
      </div>

      {/* ═══════════════════════════════════════════
          CHAPTER 3: The Gifting Dilemma
          Emotional resonance: "Care shouldn't feel like work"
          ═══════════════════════════════════════════ */}
      <ProblemSection />

      {/* ═══════════════════════════════════════════
          CHAPTER 4: TouchGift Superpowers (USPs)
          The solution: Pool, Hamper, Secret Santa, Anonymous, Corporate
          ═══════════════════════════════════════════ */}
      <SuperpowersStrip />

      {/* ═══════════════════════════════════════════
          CHAPTER 5: Collaborative Gifting Spotlight
          Signature moat: Pool a Gift interactive budget calculator & wax seal preview
          ═══════════════════════════════════════════ */}
      {hp.showPoolShowcase && <PoolGiftShowcase />}

      {/* ═══════════════════════════════════════════
          CHAPTER 6: Shelf Breadth (Curated Categories)
          Rebalanced catalog: Hampers, Scents, Office, Accessories, 18+ Spirits
          ═══════════════════════════════════════════ */}
      <CategoryRail
        tiles={categoryTiles}
        totalCount={categoryTiles.reduce((n, t) => n + t.count, 0)}
      />

      {/* ═══════════════════════════════════════════
          CHAPTER 7: Curated Collections (Deep Product Showcase)
          Hampers ←  |  Fresh Fruits ↓  |  Perfumes →
          ═══════════════════════════════════════════ */}
      <div className="w-full px-6 sm:px-8 md:px-12 lg:px-16 xl:px-20 space-y-0">
        <FeaturedRow
          title={hp.hampersRowTitle}
          subtitle={hp.hampersRowSubtitle}
          products={giftSets}
          viewAllHref="/shop?category=gift-sets"
          viewAllLabel="See all"
          tint="cool"
          marqueeDirection="left"
        />
        {hp.showFruitsRow && fruits.length > 0 && (
          <FeaturedRow
            title={hp.fruitsRowTitle}
            subtitle={`${fruits.length} sun-ripened varieties, hand-selected and packed today`}
            products={fruits}
            viewAllHref="/shop?category=fruits"
            viewAllLabel="Shop fresh fruits"
            tint="cool"
            marqueeDirection="right"
          />
        )}
        <FeaturedRow
          title={hp.perfumesRowTitle}
          subtitle={
            perfumeStats.count > 0
              ? `${perfumeStats.count} authentic fragrances, from ${formatKsh(perfumeStats.from)}`
              : "Authentic designer and niche scents"
          }
          products={perfume}
          viewAllHref="/shop?category=perfumes"
          viewAllLabel="See all"
          tint="warm"
          marqueeDirection="right"
        />
      </div>

      {/* ═══════════════════════════════════════════
          CHAPTER 8: Corporate Gifting Bridge (The B2B "Second Door")
          "Your brand, in their hands" — placed thoughtfully after establishing consumer trust
          ═══════════════════════════════════════════ */}
      {hp.showCorporateBridge && <SolutionSection shots={corporateShots} />}

      {/* ═══════════════════════════════════════════
          CHAPTER 9: Guided Discovery & Catalog Scale
          AI Gift Finder + Smart Reorder + Browse All
          ═══════════════════════════════════════════ */}
      <div className="w-full mx-auto flex flex-col sm:flex-row gap-3 px-0">
        <div className="flex-1"><SmartReorderBanner /></div>
      </div>

      {/* Interstitial — AI Gift Finder 30-Second Quiz */}
      <ScrollReveal className="w-full py-4 md:py-6" delay={0}>
        <a
          href="/gift-finder"
          className="group block relative overflow-hidden bg-gradient-to-r from-brand to-brand-deep py-6 md:py-8 px-4 md:px-6 text-white shadow-lg hover:shadow-2xl transition-all duration-500"
        >
          <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/5 rounded-full animate-pulse-soft" />
          <div className="absolute -right-4 -bottom-8 w-28 h-28 bg-gold/10 rounded-full animate-pulse-soft" style={{ animationDelay: "1s" }} />
          <div className="relative z-10 w-full max-w-[1800px] mx-auto flex flex-col md:flex-row items-center justify-center gap-6 md:gap-12">
            <div className="flex items-center gap-6">
              <div className="w-16 h-16 bg-white/15 backdrop-blur-sm rounded-2xl flex items-center justify-center shrink-0 group-hover:bg-white/25 transition-colors duration-300">
                <Target className="w-8 h-8 text-white" />
              </div>
              <div className="text-left max-w-md">
                <p className="text-gold text-xs font-semibold uppercase tracking-widest mb-1">30-Second Quiz</p>
                <h3 className="font-display text-2xl md:text-3xl font-bold mb-2">Not sure what to gift?</h3>
                <p className="text-white/70 text-sm">
                  Tell us who it&apos;s for and your budget. Our AI finds the perfect match in seconds — no browsing required.
                </p>
              </div>
            </div>
            <div className="bg-white text-brand px-8 py-4 rounded-full font-bold text-base shrink-0 group-hover:bg-gold group-hover:text-white transition-all duration-300 shadow-lg group-hover:-translate-y-1">
              Find a Gift →
            </div>
          </div>
        </a>
      </ScrollReveal>

      {/* Browse All CTA */}
      <ScrollReveal className="w-full px-6 sm:px-8 md:px-12 lg:px-16 xl:px-20 pt-2 pb-6" delay={0}>
        <Link
          href="/shop"
          className="group block bg-white dark:bg-white/[0.04] border-2 border-surface-border dark:border-white/10 hover:border-brand/30 rounded-3xl p-6 text-center transition-all duration-300 hover:shadow-card"
        >
          <div className="flex items-center justify-center gap-3">
            <ShoppingBag className="w-6 h-6 text-brand group-hover:scale-110 transition-transform duration-300" />
            <div>
              <p className="font-display text-lg font-bold group-hover:text-brand transition-colors">Browse All 1,600+ Gifts</p>
              <p className="text-xs text-brand-muted dark:text-white/60">Across 10 curated categories — something for everyone</p>
            </div>
            <svg className="w-5 h-5 text-brand-muted dark:text-white/60 group-hover:text-brand group-hover:translate-x-1 transition-all" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </div>
        </Link>
      </ScrollReveal>

      {/* ═══════════════════════════════════════════
          CHAPTER 10: Trust & Social Proof
          Real moments, 5,000+ recipients, 4.9/5 rating
          ═══════════════════════════════════════════ */}
      <SocialProof />

      {/* ═══════════════════════════════════════════
          CHAPTER 11: Physical Presence & Local Concierge
          Park Towers Westlands store, interactive map, WhatsApp
          ═══════════════════════════════════════════ */}
      <VisitUs />
    </div>
  );
}
