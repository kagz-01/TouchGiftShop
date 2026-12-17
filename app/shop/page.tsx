import { Suspense } from "react";
import Link from "next/link";
import ProductGrid from "@/components/home/ProductGrid";
import ShopFilterBar from "@/components/home/ShopFilterBar";
import { ShopRefineRail } from "@/components/shop/ShopMobileFilters";
import ShopHeaderActions from "@/components/shop/ShopHeaderActions";
import { ProductGridSkeleton } from "@/components/ui/Skeletons";
import { Sparkles, ArrowLeft, Zap, Users, ShoppingBag, ChevronRight, X, Layers, Building2 } from "lucide-react";
import type { Metadata } from "next";
import JsonLd from "@/components/seo/JsonLd";
import { SITE_URL, buildBreadcrumbSchema } from "@/lib/seo-schema";

type ShopSearchParams = {
  category?: string;
  occasion?: string;
  audience?: string;
  holiday?: string;
  cultural?: string;
  community?: string;
  budget?: string;
  tag?: string;
  minPrice?: string;
  maxPrice?: string;
  personalizable?: string;
  q?: string;
  delivery?: string;
};

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<ShopSearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const key = params.category || params.occasion || params.tag;
  const sub = key ? SUB_META[key] : null;
  const title = sub
    ? `${sub.title} in Kenya — Same-Day Nairobi Delivery`
    : params.q
    ? `Search “${params.q}” Gifts in Kenya`
    : params.personalizable
    ? "Personalized & Engraved Gifts in Kenya"
    : "Shop Curated Gifts & Hampers in Kenya";
  const description =
    sub?.subtitle ||
    "Browse curated gift hampers, corporate merchandise, designer perfumes, fresh flowers, fresh fruits, wines & custom gifts across Nairobi and Kenya. M-Pesa & card accepted.";
  const canonicalUrl = params.category
    ? `${SITE_URL}/shop?category=${encodeURIComponent(params.category)}`
    : params.occasion
    ? `${SITE_URL}/shop?occasion=${encodeURIComponent(params.occasion)}`
    : `${SITE_URL}/shop`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${title} | TouchGift`,
      description,
      url: canonicalUrl,
    },
  };
}

const SUB_META: Record<string, { title: string; subtitle: string; parent: string }> = {
  birthday: {
    title: "Birthdays",
    subtitle: "Make their milestone count with curated gift sets, designer scents, and luxury treats.",
    parent: "Occasions",
  },
  anniversary: {
    title: "Anniversaries",
    subtitle: "Celebrate years of shared love and memories with romantic, timeless luxury keepsakes.",
    parent: "Occasions",
  },
  wedding: {
    title: "Weddings",
    subtitle: "Exquisite celebratory hampers and elegant homeware for the newly-weds.",
    parent: "Occasions",
  },
  valentines: {
    title: "Valentine's Day",
    subtitle: "Curated romantic selections, artisanal chocolates, and luxury gifts for your special someone.",
    parent: "Occasions",
  },
  "mothers-day": {
    title: "Mother's Day",
    subtitle: "Spoil the remarkable mothers with pampering wellness sets and floral elegance.",
    parent: "Occasions",
  },
  "fathers-day": {
    title: "Father's Day",
    subtitle: "Executive essentials, fine leather, and premium spirits tailored for him.",
    parent: "Occasions",
  },
  "end-of-year": {
    title: "End of Year & Holidays",
    subtitle: "Thoughtful holiday appreciation hampers for valued clients and dedicated teams.",
    parent: "Occasions",
  },
  workiversary: {
    title: "Workiversaries",
    subtitle: "Celebrate employee loyalty and career milestones with distinction.",
    parent: "Occasions",
  },
  onboarding: {
    title: "Client & Staff Onboarding",
    subtitle: "Start new relationships with premium welcome kits and branded executive gifts.",
    parent: "Occasions",
  },
  "gift-sets": {
    title: "Gift Sets & Hampers",
    subtitle: "Signature handcrafted boxes packed with gourmet treats and memorable surprises.",
    parent: "Categories",
  },
  perfumes: {
    title: "Luxury Fragrances",
    subtitle: "Authentic designer scents for him & her, elegantly boxed for same-day delivery.",
    parent: "Categories",
  },
  flowers: {
    title: "Fresh Flowers",
    subtitle: "Hand-tied bouquets sourced daily and delivered fresh across Nairobi.",
    parent: "Categories",
  },
  drinks: {
    title: "Wine & Spirits",
    subtitle: "Celebratory champagne, vintage wines, and premium whiskeys for every toast.",
    parent: "Categories",
  },
  "fruits-edibles": {
    title: "Fresh Fruits",
    subtitle: "Sun-ripened, hand-selected and packed the day it leaves us. From exotic dragon fruit to Kenyan classics.",
    parent: "Categories",
  },
  fruits: {
    title: "Fresh Fruits",
    subtitle: "Sun-ripened, hand-selected and packed the day it leaves us. From exotic dragon fruit to Kenyan classics.",
    parent: "Categories",
  },
  apparel: {
    title: "Wearables & Apparel",
    subtitle: "Branded jackets, executive polo shirts, and custom merch.",
    parent: "Categories",
  },
  drinkware: {
    title: "Drinkware",
    subtitle: "Double-walled thermal flasks, custom travel mugs, and artisan tumblers.",
    parent: "Categories",
  },
  "stationery-office": {
    title: "Stationery & Executive",
    subtitle: "Fine journals, engraved pens, and bespoke desk organizers.",
    parent: "Categories",
  },
  "awards-trophies": {
    title: "Awards & Trophies",
    subtitle: "Crystal trophies and personalized plaques celebrating excellence.",
    parent: "Categories",
  },
  "tech-gadgets": {
    title: "Tech & Gadgets",
    subtitle: "Smart desk clocks, Bluetooth speakers, magnetic powerbanks & tech accessories.",
    parent: "Categories",
  },
  premium: {
    title: "The Platinum Edit",
    subtitle: "Our most exclusive luxury creations for moments that demand perfection.",
    parent: "Collections",
  },
  corporate: {
    title: "Corporate Essentials",
    subtitle: "Professional branded gift sets and bulk merchandise for enterprise partners.",
    parent: "Collections",
  },
  sustainable: {
    title: "Eco-Friendly & Sustainable",
    subtitle: "Consciously crafted gifts using organic, renewable, and biodegradable materials.",
    parent: "Collections",
  },
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    occasion?: string;
    audience?: string;
    holiday?: string;
    cultural?: string;
    community?: string;
    budget?: string;
    tag?: string;
    minPrice?: string;
    maxPrice?: string;
    personalizable?: string;
    q?: string;
    delivery?: string;
  }>;
}) {
  const params = await searchParams;
  const filterKey =
    params.category ||
    params.occasion ||
    params.tag ||
    params.audience ||
    params.holiday ||
    params.cultural ||
    params.community;

  const meta = filterKey ? SUB_META[filterKey] : null;
  const parentCategory = meta?.parent || (params.occasion ? "Occasions" : params.tag ? "Collections" : "Categories");

  let displayTitle = meta?.title;
  if (!displayTitle) {
    if (params.q) {
      displayTitle = `Results for “${params.q}”`;
    } else if (params.budget) {
      displayTitle = `Budget: ${params.budget}`;
    } else if (params.minPrice || params.maxPrice) {
      displayTitle = `Price KSh ${params.minPrice ?? "0"} - ${params.maxPrice ?? "10,000+"}`;
    } else if (params.personalizable) {
      displayTitle = "Personalized Gifts";
    } else if (filterKey) {
      displayTitle = filterKey.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
    } else {
      displayTitle = "All Gifts";
    }
  }

  const displaySubtitle =
    meta?.subtitle ||
    (params.q
      ? "Showing all matching gifts from our Nairobi catalog."
      : "Browse our curated collection · Same-day Nairobi delivery");

  const hasActiveFilter = Boolean(
    filterKey || params.q || params.budget || params.minPrice || params.maxPrice || params.personalizable
  );

  return (
    <div className="min-h-screen section-theme-f">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", url: "/" },
          { name: "Shop Gifts", url: "/shop" },
          ...(filterKey ? [{ name: displayTitle, url: `/shop?category=${filterKey}` }] : []),
        ])}
      />
      {/* ── Sticky header: back / active title / AI Match + mobile cart & menu
          (+ 1-tap category & filter strip below) ── */}
      <div
        className="border-b sticky top-0 z-30"
        style={{ backgroundColor: "var(--header-bg-scrolled)", borderColor: "var(--surface-border)" }}
      >
        <div className="page-container-capped py-2.5 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-1.5 text-sm transition-colors flex-shrink-0 min-h-[40px] min-w-[40px] p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5"
              style={{ color: "var(--text-muted)" }}
              aria-label="Back to home"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Home</span>
            </Link>
            <h1
              className="font-display font-bold text-base sm:text-lg truncate md:hidden"
              style={{ color: "var(--text-primary)" }}
            >
              {displayTitle}
            </h1>
          </div>

          <div className="flex-1 max-w-lg mx-auto hidden md:block">
            <div className="relative">
              <Sparkles className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-brand" />
              <Link
                href="/gift-finder"
                className="flex items-center w-full rounded-xl pl-10 pr-4 py-2.5 text-sm transition-all"
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--surface-border)",
                  color: "var(--text-muted)",
                }}
              >
                Ask AI to find the perfect gift…
              </Link>
            </div>
          </div>

          {/* Mobile: cart + utility menu + AI match */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <Link
              href="/gift-finder"
              className="flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-brand/8 text-brand rounded-xl text-xs font-bold hover:bg-brand hover:text-white transition-all whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Match</span>
            </Link>
            <ShopHeaderActions />
          </div>
        </div>

        {/* Mobile: 1-tap category strip + compact Sort/Filter row */}
        <div className="lg:hidden">
          <Suspense fallback={null}>
            <ShopRefineRail />
          </Suspense>
        </div>
      </div>

      {/* ── Desktop Header & Filter Bar (hidden cleanly on compact mobile so products start immediately) ── */}
      <div className="page-container-capped pt-3 md:pt-5 pb-2 md:pb-3">
        {hasActiveFilter && (
          <div className="hidden md:flex items-center justify-between gap-3 flex-wrap mb-3">
            <nav className="flex items-center gap-1.5 text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              <Link href="/" className="hover:text-brand transition-colors">Home</Link>
              <ChevronRight className="w-3 h-3 opacity-40" />
              <Link href="/shop" className="hover:text-brand transition-colors">{parentCategory}</Link>
              <ChevronRight className="w-3 h-3 opacity-40" />
              <span className="font-bold" style={{ color: "var(--text-primary)" }}>{displayTitle}</span>
            </nav>

            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-brand/10 hover:bg-brand/15 text-brand rounded-xl text-xs font-bold transition-all"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear filter ({displayTitle})</span>
            </Link>
          </div>
        )}

        {/* Desktop heading row */}
        <div className="hidden md:flex items-end justify-between flex-wrap gap-3 mb-3">
          <div>
            <h1
              className="font-display text-2xl lg:text-3xl font-bold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              {displayTitle}
            </h1>
            <p className="text-xs md:text-sm mt-0.5 max-w-2xl" style={{ color: "var(--text-muted)" }}>
              {displaySubtitle}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/gift-lab/build-hamper"
              className="flex items-center gap-1.5 px-3 py-2 border rounded-xl text-xs font-semibold transition-all shadow-xs whitespace-nowrap"
              style={{ background: "var(--card-bg)", borderColor: "var(--surface-border)", color: "var(--text-muted)" }}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Build Hamper
            </Link>
            <Link
              href="/pool/create"
              className="flex items-center gap-1.5 px-3 py-2 border rounded-xl text-xs font-semibold transition-all shadow-xs whitespace-nowrap"
              style={{ background: "var(--card-bg)", borderColor: "var(--surface-border)", color: "var(--text-muted)" }}
            >
              <Users className="w-3.5 h-3.5" />
              Pool a Gift
            </Link>
            <Link
              href="/surprise"
              className="flex items-center gap-1.5 px-3 py-2 border rounded-xl text-xs font-semibold transition-all shadow-xs whitespace-nowrap"
              style={{ background: "var(--card-bg)", borderColor: "var(--surface-border)", color: "var(--text-muted)" }}
            >
              <Zap className="w-3.5 h-3.5" />
              Send Anonymously
            </Link>
          </div>
        </div>

        {/* Filter Bar (desktop) */}
        <div className="sticky top-[calc(var(--header-h,130px)+8px)] z-20 hidden lg:block">
          <Suspense fallback={null}>
            <ShopFilterBar />
          </Suspense>
        </div>
      </div>

      {/* ── Product grid (starts immediately above the fold on mobile & desktop!) ── */}
      <div className="page-container-capped pb-10">
        <Suspense fallback={<ProductGridSkeleton />}>
          <ProductGrid searchParams={Promise.resolve(params)} hideHeading />
        </Suspense>
      </div>

      {/* ── Secondary Discovery & Corporate B2B Card (tucked cleanly AFTER browsing gifts) ── */}
      <div className="page-container-capped pb-16 space-y-4">
        {/* Quick gifting shortcuts for mobile shoppers */}
        <div className="flex md:hidden items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
          <Link
            href="/gift-lab/build-hamper"
            className="flex items-center gap-1.5 px-3.5 py-2 border rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
            style={{ background: "var(--card-bg)", borderColor: "var(--surface-border)", color: "var(--text-muted)" }}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Build Hamper
          </Link>
          <Link
            href="/pool/create"
            className="flex items-center gap-1.5 px-3.5 py-2 border rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
            style={{ background: "var(--card-bg)", borderColor: "var(--surface-border)", color: "var(--text-muted)" }}
          >
            <Users className="w-3.5 h-3.5" />
            Pool a Gift
          </Link>
          <Link
            href="/surprise"
            className="flex items-center gap-1.5 px-3.5 py-2 border rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
            style={{ background: "var(--card-bg)", borderColor: "var(--surface-border)", color: "var(--text-muted)" }}
          >
            <Zap className="w-3.5 h-3.5" />
            Send Anonymously
          </Link>
        </div>

        {/* Corporate B2B Wholesale */}
        <div className="p-4 rounded-2xl border border-brand/20 bg-brand/[0.04] dark:bg-brand/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand text-white flex items-center justify-center shrink-0 shadow-sm">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand/10 text-brand dark:text-brand-light">
                  Corporate &amp; Teams
                </span>
                <span className="text-xs font-bold text-gray-900 dark:text-white">
                  Ordering 10+ gifts or custom team merchandise?
                </span>
              </div>
              <p className="text-xs text-gray-600 dark:text-zinc-400 mt-0.5">
                Unlock 10%–25% wholesale volume discounts, free logo branding proofs, and KRA eTIMS invoices.
              </p>
            </div>
          </div>
          <Link
            href="/corporate/catalog"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand hover:bg-brand-deep text-white font-bold text-xs shrink-0 shadow-sm transition-all min-h-[44px]"
          >
            <span>Explore B2B Catalog &amp; Rates</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Bottom AI nudge */}
        <div className="relative overflow-hidden bg-gradient-to-br from-brand-dark via-brand to-brand-light rounded-3xl p-7 sm:p-8 flex items-center justify-between gap-6 flex-wrap">
          <div className="absolute top-0 right-0 w-48 h-48 bg-white/5 rounded-full translate-x-16 -translate-y-16" />
          <div className="relative z-10">
            <p className="text-[12px] font-semibold text-white/60 uppercase tracking-wider mb-1">Can&apos;t decide?</p>
            <h3 className="font-display text-xl font-bold text-white mb-1">Let AI find the perfect gift.</h3>
            <p className="text-white/60 text-sm">Answer 3 quick questions — get a personalised list in seconds.</p>
          </div>
          <Link
            href="/gift-finder"
            className="relative z-10 flex-shrink-0 flex items-center gap-2 px-6 py-3.5 bg-gold text-brand-deep font-bold rounded-2xl hover:shadow-gold hover:-translate-y-0.5 transition-all"
          >
            <Sparkles className="w-4 h-4" />
            Try AI Gift Match
          </Link>
        </div>
      </div>
    </div>
  );
}
