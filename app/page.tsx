import { Suspense } from "react";
import Link from "next/link";
import { ShoppingBag, Sparkles, Clock, Camera, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import {
  HeroCinematic,
  ProblemSection,
  SolutionSection,
  SocialProof,
} from "@/components/home/StorytellingHome";
import VerticalProductColumns from "@/components/home/VerticalProductColumns";
import CategoryRail from "@/components/home/CategoryRail";
import BoutiqueShowcase, { type BentoCategorySlide } from "@/components/home/BoutiqueShowcase";
import SuperpowersStrip from "@/components/home/SuperpowersStrip";
import VisitUs from "@/components/home/VisitUs";
import { MobileGiftRail } from "@/components/home/MobileGiftRail";
import { createClient } from "@supabase/supabase-js";
import type { Product } from "@/lib/types";
import { optimizeProductImagesList, optimizeImageUrl } from "@/lib/image-url";
import { getSiteConfig } from "@/lib/site-config";
import AuthErrorRedirect from "@/components/auth/AuthErrorRedirect";
import { HOME_FAQS } from "@/components/seo/KenyaGiftingGuide";
import JsonLd from "@/components/seo/JsonLd";
import { SITE_URL, buildFaqSchema } from "@/lib/seo-schema";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const { config } = await getSiteConfig();
  const seo = config.seo;
  return {
    title: { absolute: seo.homeTitle },
    description: seo.homeDescription,
    keywords: seo.keywords,
    alternates: { canonical: SITE_URL },
    ...(seo.googleSiteVerification
      ? { verification: { google: seo.googleSiteVerification } }
      : {}),
    openGraph: {
      title: seo.homeTitle,
      description: seo.homeDescription,
      url: SITE_URL,
      type: "website",
      locale: "en_KE",
      images: [{ url: "/logo/logo.webp", width: 1200, height: 630, alt: "TouchGift — Gift Shop in Kenya" }],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.homeTitle,
      description: seo.homeDescription,
      images: ["/logo/logo.webp"],
    },
  };
}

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
 * Rebalanced category showcase + pre-selected Bento slides in a single query:
 * fetches active stock across all storefront departments once on SSR.
 */
async function getCatalogShowcaseData(): Promise<{
  categoryTiles: CategoryTile[];
  bentoSlides: BentoCategorySlide[];
}> {
  const wanted = [
    "flowers",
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
    .select("id, slug, name, price, sale_price, image_url, sku, in_stock, is_coming_soon, is_personalizable, size_variants, color_variants, product_categories!inner(categories!inner(slug,name))")
    .eq("in_stock", true)
    .in("product_categories.categories.slug", wanted);

  type Row = Product & {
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
    "flowers": { displayName: "Fresh Flowers", badge: "Same-Day 🌸" },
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

  // ── Rotating Bento Slides (5 unique photographed products per category) ──
  const bentoOrder: Array<{
    slug: string;
    eyebrow: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    fullBleed?: boolean;
  }> = [
    {
      slug: "flowers",
      eyebrow: "Nairobi Florist Table",
      title: "Fresh Flowers & Bouquets",
      subtitle: "Hand-tied roses, lilies & seasonal blooms delivered same-day across Nairobi.",
      ctaLabel: "Shop all bouquets",
      fullBleed: true,
    },
    {
      slug: "gift-sets",
      eyebrow: "Ready To Present",
      title: "Gift Sets & Hampers",
      subtitle: "Curated luxury boxes and bespoke ensembles, wrapped with ribbon and custom notes.",
      ctaLabel: "Shop all hampers",
    },
    {
      slug: "perfumes",
      eyebrow: "Signature Scents",
      title: "Designer Fragrances",
      subtitle: "Authentic designer and niche Eau de Parfum bottles ready for immediate gifting.",
      ctaLabel: "Shop all fragrances",
    },
    {
      slug: "drinks",
      eyebrow: "Cellar & Celebration",
      title: "Fine Wines & Spirits",
      subtitle: "Select vintages, single malts, and sparkling toasts for milestone moments (18+).",
      ctaLabel: "Shop wines & spirits",
    },
    {
      slug: "fruits",
      eyebrow: "Picked Fresh Daily",
      title: "Fresh From The Orchard",
      subtitle: "Sun-ripened exotic varieties and orchard hampers packed to order.",
      ctaLabel: "Shop fresh fruits",
    },
    {
      slug: "drinkware",
      eyebrow: "Custom Engraving Ready",
      title: "Drinkware & Tumblers",
      subtitle: "Insulated tumblers, ceramic mugs, and gift sets built for everyday use.",
      ctaLabel: "Shop drinkware",
    },
    {
      slug: "stationery-office",
      eyebrow: "Executive Desk",
      title: "Stationery & Office",
      subtitle: "Clean leather journals, metal pens, and corporate desk gift kits.",
      ctaLabel: "Shop stationery",
    },
    {
      slug: "awards-trophies",
      eyebrow: "Milestones & Recognition",
      title: "Awards & Trophies",
      subtitle: "Crystal trophies and bespoke plaques engraved for teams and honorees.",
      ctaLabel: "Shop awards",
    },
  ];

  const bentoSlides: BentoCategorySlide[] = [];
  for (const spec of bentoOrder) {
    const rawRows = byslug.get(spec.slug)?.rows ?? [];
    const seen = new Set<string>();
    const picked: Product[] = [];
    for (const r of rawRows) {
      if (!r.image_url || seen.has(r.id)) continue;
      seen.add(r.id);
      picked.push({
        ...r,
        image_url: optimizeImageUrl(r.image_url, 640) ?? r.image_url,
      });
      if (picked.length >= 5) break;
    }
    if (picked.length >= 3) {
      bentoSlides.push({
        slug: spec.slug,
        eyebrow: spec.eyebrow,
        title: spec.title,
        subtitle: spec.subtitle,
        href: `/shop?category=${spec.slug}`,
        ctaLabel: spec.ctaLabel,
        fullBleed: spec.fullBleed,
        products: picked,
      });
    }
  }

  return { categoryTiles: [...generalTiles, ...drinkTiles], bentoSlides };
}


async function getFeaturedProducts() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const [trending, lastMinute, flowers, perfume, giftSets, fruits, corporateShots, catalogData] =
    await Promise.all([
      supabase
        .from("products")
        .select("*")
        .eq("in_stock", true)
        .order("created_at", { ascending: false })
        .limit(8)
        .then((r) => (r.data ?? []) as Product[]),

      // "Last Minute" reads as "the most gift you can get inside the budget,
      // today" — so rank by value, not by cheapest-first.
      supabase
        .from("products")
        .select("*")
        .eq("in_stock", true)
        .lte("price", 3000)
        .order("price", { ascending: false })
        .limit(8)
        .then((r) => (r.data ?? []) as Product[]),

      getByCategory("flowers", 8),
      getByCategory("perfumes", 8),
      getByCategory("gift-sets", 8),
      getByCategory("fruits", 8),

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

      getCatalogShowcaseData(),
    ]);

  [trending, lastMinute, flowers, perfume, giftSets, fruits].forEach((list) =>
    optimizeProductImagesList(list)
  );

  return {
    trending,
    lastMinute,
    flowers,
    perfume,
    giftSets,
    fruits,
    corporateShots,
    categoryTiles: catalogData.categoryTiles,
    bentoSlides: catalogData.bentoSlides,
  };
}

export default async function HomePage() {
  const [
    { trending, lastMinute, flowers, perfume, giftSets, fruits, corporateShots, categoryTiles, bentoSlides },
    { config: siteConfig },
  ] = await Promise.all([getFeaturedProducts(), getSiteConfig()]);
  const hp = siteConfig.homepage;

  return (
    <div className="overflow-x-clip">
      {/* Catch Supabase auth errors that land on the homepage (e.g. expired magic links) */}
      <Suspense fallback={null}>
        <AuthErrorRedirect />
      </Suspense>

      {/* ═══════════════════════════════════════════
          CHAPTER 1: The Emotional Hook + Instant Trust Breaker
          ═══════════════════════════════════════════ */}
      <HeroCinematic initialSiteConfig={siteConfig} />

      <div className="border-y border-surface-border bg-white/80 dark:bg-black/30 backdrop-blur-sm">
        <div className="page-container-capped py-3 flex flex-wrap items-center justify-center sm:justify-between gap-x-6 gap-y-2 text-xs font-semibold text-theme-heading">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-brand" />
            Same-day dispatch across Nairobi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5 text-brand" />
            Photo proof before the rider leaves
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-brand" />
            Instant M-Pesa &amp; anonymous delivery option
          </span>
        </div>
      </div>

      {/* ═══════════════════════════════════════════
          MOBILE ONLY: Instant Gift Entry Rail
          ═══════════════════════════════════════════ */}
      <MobileGiftRail />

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
                flowers.slice(0, 3),
                fruits.slice(0, 3),
                perfume.slice(0, 3),
                giftSets.slice(0, 3)
              ).slice(0, 8),
              direction: "down",
              speed: 65,
            },
          ]}
          height={520}
        />
      </div>

      {/* ═══════════════════════════════════════════
          CHAPTER 3: Shelf Breadth (Snap Category Shelf) + Interactive Boutique Collections
          Buyers go straight from discovery to quick-buy bouquets, hampers & scents
          ═══════════════════════════════════════════ */}
      <CategoryRail
        tiles={categoryTiles}
        totalCount={categoryTiles.reduce((n, t) => n + t.count, 0)}
      />

      <BoutiqueShowcase slides={bentoSlides} />

      {/* Ornamental Section Breaker — Shopping to Brand Story */}
      <div className="page-container-capped flex items-center gap-4 py-2" aria-hidden="true">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gold/40 to-transparent" />
        <span className="text-gold text-xs tracking-widest">✦</span>
        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gold/40 to-transparent" />
      </div>

      {/* ═══════════════════════════════════════════
          CHAPTER 4: Why TouchGift (Dilemma + Superpowers)
          ═══════════════════════════════════════════ */}
      <ProblemSection />

      <SuperpowersStrip />

      {/* ═══════════════════════════════════════════
          CHAPTER 5: Corporate Gifting Bridge (The B2B "Second Door")
          ═══════════════════════════════════════════ */}
      {hp.showCorporateBridge && <SolutionSection shots={corporateShots} />}

      {/* ═══════════════════════════════════════════
          CHAPTER 6: Unified Conversion Band (Shop All + 30s AI Match)
          ═══════════════════════════════════════════ */}
      <section className="py-8 md:py-10 page-container-capped">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-brand to-brand-deep px-6 py-8 sm:px-10 sm:py-10 text-white shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-gold text-xs font-bold uppercase tracking-[0.2em] mb-2">
              Ready to send today
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight mb-2">
              Browse all curated gifts — or let AI pick in 30 seconds.
            </h2>
            <p className="text-white/75 text-sm">
              Zero guesswork, fast M-Pesa checkout, and live delivery tracking across Nairobi &amp; Kenya.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 bg-white text-brand px-6 py-3.5 rounded-full font-bold text-sm hover:bg-gold hover:text-white transition-all shadow-lg"
            >
              <ShoppingBag className="w-4 h-4" />
              Browse All Gifts →
            </Link>
            <Link
              href="/gift-finder"
              className="inline-flex items-center gap-2 border border-white/30 bg-white/10 backdrop-blur-sm text-white px-5 py-3.5 rounded-full font-bold text-sm hover:bg-white/20 transition-all"
            >
              <Sparkles className="w-4 h-4 text-gold" />
              30s Gift Quiz
            </Link>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════
          CHAPTER 7: Trust & Social Proof
          ═══════════════════════════════════════════ */}
      <SocialProof catalogCount={categoryTiles.reduce((n, t) => n + t.count, 0)} />

      {/* ═══════════════════════════════════════════
          CHAPTER 8: Physical Presence, Concierge & Single FAQ Accordion
          ═══════════════════════════════════════════ */}
      <VisitUs />
      <JsonLd data={buildFaqSchema(HOME_FAQS)} />
    </div>
  );
}
