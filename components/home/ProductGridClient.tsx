"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { cn, formatKsh } from "@/lib/utils";
import { resolveColorCss } from "@/lib/color-map";
import { getProductBadges } from "@/lib/product-badges";
import { parseProductUnitInfo, type ProductUnitKind } from "@/lib/product-units";
import type { Product } from "@/lib/types";
import CategorySuggestions from "./CategorySuggestions";
import ProductHoverImage from "@/components/product/ProductHoverImage";
import { useCart } from "@/lib/cart";
import {
  Loader2,
  Pencil,
  PackageSearch,
  Sparkles,
  X,
  ShoppingBag,
  Check,
  Plus,
  Scale,
  Flower2,
  Droplets,
  Package,
  Layers,
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { MotionCard } from "@/components/motion/MotionCard";
import { PoolShopBanner } from "@/components/pool/PoolShopBanner";
import {
  addProductToPoolDraft,
  loadPoolDraft,
  type PoolDraftState,
} from "@/lib/pool-draft";

function UnitSpecIcon({ kind }: { kind: ProductUnitKind | null }) {
  switch (kind) {
    case "stems":
      return <Flower2 className="w-3 h-3 text-[#9B1B5A] shrink-0" aria-hidden="true" />;
    case "weight":
      return <Scale className="w-3 h-3 text-amber-700 shrink-0" aria-hidden="true" />;
    case "volume":
      return <Droplets className="w-3 h-3 text-sky-700 shrink-0" aria-hidden="true" />;
    case "pack":
      return <Package className="w-3 h-3 text-emerald-700 shrink-0" aria-hidden="true" />;
    default:
      return <Layers className="w-3 h-3 text-stone-600 shrink-0" aria-hidden="true" />;
  }
}

export function ProductCard({
  product,
  index,
  categorySlug,
  poolPickTarget,
  onPickForPool,
}: {
  product: Product;
  index: number;
  categorySlug?: string;
  poolPickTarget?: string | null;
  onPickForPool?: (product: Product) => void;
}) {
  const { addItem } = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const badges = getProductBadges(product, index, categorySlug);
  const hasSale = product.sale_price && product.sale_price < product.price;
  const hasColors = product.color_variants && product.color_variants.length > 0;
  const canQuickAdd =
    !product.is_coming_soon &&
    product.in_stock &&
    !product.is_personalizable &&
    !hasColors &&
    (!product.size_variants || product.size_variants.length <= 1);

  function handleQuickAdd() {
    if (!canQuickAdd) return;
    addItem(product, 1, {
      selectedSize: product.size_variants?.[0]?.name,
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1400);
  }

  return (
    <div
      className="group block animate-fade-in-up"
      style={{ animationDelay: `${Math.min((index % 24) * 50, 400)}ms` }}
    >
      <MotionCard className="gift-card !rounded-2xl overflow-hidden">
        {/* Image canvas — seamless pure-white studio plate prevents dark-mode cutouts;
            flowers match native 4:5 full-bleed framing, 1:1 studio goods fill square cleanly */}
        <div
          className={cn(
            "relative bg-white overflow-hidden",
            categorySlug === "flowers" ? "aspect-[4/5]" : "aspect-square"
          )}
        >
          <Link
            href={`/product/${product.slug}`}
            className="block w-full h-full no-underline"
          >
            <ProductHoverImage
              primarySrc={product.image_url}
              images={product.images}
              alt={product.name}
              sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
              fit={categorySlug === "flowers" ? "cover" : "contain"}
            />

            {/* Subtle bottom hover lift */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

            {/* Quick view */}
            <div
              className={cn(
                "hidden sm:block absolute bottom-2.5 left-2.5 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0",
                canQuickAdd ? "right-12" : "right-2.5"
              )}
            >
              <div className="bg-[#9B1B5A] rounded-xl px-3 py-2.5 text-center text-xs font-bold text-white shadow-md">
                View / Buy →
              </div>
            </div>

            {/* Badges — cap to 1 compact pill so bouquet blooms stay unobstructed */}
            <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
              {hasSale ? (
                <span className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
                  SALE
                </span>
              ) : badges.slice(0, 1).map((badge) => (
                <span
                  key={badge.label}
                  className={`${badge.color} text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm flex items-center gap-1`}
                >
                  <span>{badge.emoji}</span>
                  {badge.label}
                </span>
              ))}
            </div>

            {/* Coming soon */}
            {product.is_coming_soon && (
              <div className="absolute top-3 right-3 bg-brand-deep text-gold text-[12px] font-bold px-2 py-1 rounded-lg uppercase tracking-wider">
                Coming soon
              </div>
            )}

            {/* Out of stock */}
            {!product.in_stock && !product.is_coming_soon && (
              <div className="absolute top-3 right-3 bg-brand-deep/80 text-white text-xs px-2 py-1 rounded-lg font-medium">
                Sold out
              </div>
            )}
          </Link>

          {poolPickTarget && onPickForPool && product.in_stock && !product.is_coming_soon ? (
            <button
              type="button"
              onClick={() => {
                onPickForPool(product);
                setJustAdded(true);
                setTimeout(() => setJustAdded(false), 1400);
              }}
              className={cn(
                "absolute bottom-2.5 left-2.5 right-2.5 z-20 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md transition-all",
                justAdded
                  ? "bg-emerald-600 text-white"
                  : "bg-brand text-white hover:bg-brand-dark"
              )}
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Added to Pool!
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  {poolPickTarget.startsWith("poll-")
                    ? `Pick for Option ${Number(poolPickTarget.replace("poll-", "")) + 1}`
                    : "Add to Pool"}
                </>
              )}
            </button>
          ) : canQuickAdd ? (
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label={`Quick add ${product.name} to cart`}
              title={justAdded ? "Added to cart" : "Quick add to cart"}
              className={cn(
                "absolute bottom-2.5 right-2.5 z-10 w-8 h-8 rounded-full flex items-center justify-center shadow-md border transition-all active:scale-90",
                justAdded
                  ? "bg-emerald-600 border-emerald-600 text-white"
                  : "bg-white/95 dark:bg-zinc-900/95 border-black/10 dark:border-white/15 text-brand hover:bg-brand hover:text-white hover:border-brand"
              )}
            >
              {justAdded ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
            </button>
          ) : !product.is_coming_soon && product.in_stock ? (
            <Link
              href={`/product/${product.slug}`}
              className="sm:hidden absolute bottom-2 right-2 z-10 px-2.5 py-1 rounded-full bg-[#9B1B5A] text-white text-[11px] font-bold shadow-md"
            >
              View →
            </Link>
          ) : null}
        </div>

        {/* Content */}
        <Link href={`/product/${product.slug}`} className="block no-underline p-3 md:p-4">
          <h3 
            className="font-display font-semibold text-sm mb-1.5 line-clamp-2 transition-colors leading-snug min-h-[2.5rem]"
            style={{ color: "var(--text-primary)" }}
          >
            {product.name}
          </h3>

          {/* Price */}
          <div className="flex items-baseline gap-1.5 flex-wrap mb-1.5">
            {hasSale ? (
              <>
                <p className="text-red-500 font-bold text-base">{formatKsh(product.sale_price!)}</p>
                <p className="text-sm line-through opacity-60" style={{ color: "var(--text-primary)" }}>{formatKsh(product.price)}</p>
              </>
            ) : (
              <p className="text-[#8A6216] font-bold text-base">{formatKsh(product.price)}</p>
            )}
            {(() => {
              const unitInfo = parseProductUnitInfo(product);
              return unitInfo.priceSuffix ? (
                <span className="text-xs font-semibold text-brand-deep/75">
                  {unitInfo.priceSuffix}
                </span>
              ) : null;
            })()}
          </div>

          {/* Specs row */}
          {product.product_specs && product.product_specs.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-1.5">
              {product.product_specs.slice(0, 3).map((spec) => (
                <span
                  key={spec.spec_key}
                  className="inline-flex items-center gap-0.5 text-[12px] bg-gray-50 border border-black/5 text-gray-500 rounded-full px-1.5 py-0.5"
                  title={`${spec.spec_key}: ${spec.spec_value}`}
                >
                  
                  {spec.spec_value}
                </span>
              ))}
            </div>
          )}

          {/* Color dots */}
          {hasColors && (
            <div className="flex items-center gap-1 mb-1.5 flex-wrap">
              {product.color_variants!.slice(0, 6).map((cv, i) => (
                <span
                  key={i}
                  className="w-3.5 h-3.5 rounded-full border border-black/15 shadow-xs"
                  style={{ background: resolveColorCss(cv.name, (cv as { hex?: string }).hex) }}
                  title={cv.name.trim()}
                />
              ))}
              {product.color_variants!.length > 6 && (
                <span className="text-[11px] font-semibold text-brand-muted ml-0.5">+{product.color_variants!.length - 6}</span>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            {product.is_personalizable && (
              <span className="text-[11px] font-bold bg-[#9B1B5A]/10 text-[#7C1447] border border-[#9B1B5A]/20 px-2 py-0.5 rounded-full flex-shrink-0">
                <Pencil className="w-3 h-3 inline-block -mt-0.5 mr-0.5" aria-hidden="true" /> Custom
              </span>
            )}
            {(() => {
              const unitInfo = parseProductUnitInfo(product);
              if (!unitInfo.badgeLabel) return null;
              return (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border flex-shrink-0",
                    unitInfo.kind === "stems"
                      ? "bg-[#9B1B5A]/8 text-[#9B1B5A] border-[#9B1B5A]/20"
                      : unitInfo.kind === "weight"
                      ? "bg-amber-50 text-amber-900 border-amber-200"
                      : unitInfo.kind === "volume"
                      ? "bg-sky-50 text-sky-900 border-sky-200"
                      : "bg-[#FCF6F0] text-brand-deep border-brand/15"
                  )}
                >
                  <UnitSpecIcon kind={unitInfo.kind} />
                  {unitInfo.badgeLabel}
                </span>
              );
            })()}
          </div>
        </Link>
      </MotionCard>
    </div>
  );
}

export default function ProductGridClient({
  initialProducts,
  initialHasMore,
  totalCount,
  category,
  occasion,
  budget,
  search,
  subcat,
  heading,
  hideHeading,
  sort,
  newArrivals,
  onSale,
  personalizable,
  color,
  size,
  tag,
  minRating,
  minPrice,
  maxPrice,
}: {
  initialProducts: Product[];
  initialHasMore: boolean;
  totalCount: number;
  category?: string;
  occasion?: string;
  budget?: string;
  search?: string;
  subcat?: string;
  heading?: string;
  hideHeading?: boolean;
  sort?: string;
  newArrivals?: string;
  onSale?: string;
  personalizable?: string;
  color?: string;
  size?: string;
  tag?: string;
  minRating?: string;
  minPrice?: string;
  maxPrice?: string;
}) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [poolPickTarget, setPoolPickTarget] = useState<string | null>(null);
  const [poolDraft, setPoolDraft] = useState<PoolDraftState | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const pick = new URLSearchParams(window.location.search).get("poolPick");
    if (pick) {
      setPoolPickTarget(pick);
      setPoolDraft(loadPoolDraft());
    }
  }, []);

  const handlePickProductForPool = (product: Product) => {
    if (!poolPickTarget) return;
    const unitPrice =
      product.sale_price && product.sale_price < product.price
        ? Number(product.sale_price)
        : Number(product.price);
    const updated = addProductToPoolDraft(poolPickTarget, {
      id: product.id,
      name: product.name,
      price: unitPrice,
      imageUrl: product.image_url || "",
      description: product.description?.slice(0, 120) || "",
    });
    setPoolDraft(updated);
    if (poolPickTarget.startsWith("poll-")) {
      router.push("/pool/create?resume=2");
    }
  };

  // router.refresh() re-renders the server component and passes new props, but
  // client state is preserved — sync it so catalog broadcasts actually show.
  useEffect(() => {
    setProducts(initialProducts);
    setHasMore(initialHasMore);
    setPage(1);
  }, [initialProducts, initialHasMore]);

  // Real-time: refresh when admin changes anything in the catalog
  useEffect(() => {
    if (typeof window === "undefined" || !("WebSocket" in window)) return;

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const onCatalogChange = () => router.refresh();

    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel("shop-products-live")
        .on("broadcast", { event: "product-created" }, onCatalogChange)
        .on("broadcast", { event: "product-updated" }, onCatalogChange)
        .on("broadcast", { event: "product-deleted" }, onCatalogChange)
        .on("broadcast", { event: "products-imported" }, onCatalogChange)
        .on("broadcast", { event: "specs-changed" }, onCatalogChange)
        .subscribe();
    } catch {
      // WebSocket not available — skip real-time
    }

    return () => {
      if (channel) {
        try {
          supabase.removeChannel(channel);
        } catch {
          // ignore
        }
      }
    };
  }, [router]);

  const loadMore = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page + 1), limit: "24" });
      if (category) params.set("category", category);
      if (occasion) params.set("occasion", occasion);
      if (budget) params.set("budget", budget);
      if (search) params.set("q", search);
      if (subcat) params.set("subcat", subcat);
      if (sort) params.set("sort", sort);
      if (newArrivals) params.set("newArrivals", newArrivals);
      if (onSale) params.set("onSale", onSale);
      if (personalizable) params.set("personalizable", personalizable);
      if (color) params.set("color", color);
      if (size) params.set("size", size);
      if (tag) params.set("tag", tag);
      if (minRating) params.set("minRating", minRating);
      if (minPrice) params.set("minPrice", minPrice);
      if (maxPrice) params.set("maxPrice", maxPrice);
      const res = await fetch(`/api/products?${params}`);
      const data = await res.json();
      setProducts((prev) => [...prev, ...(data.products ?? [])]);
      setHasMore(data.hasMore ?? false);
      setPage((p) => p + 1);
    } catch {
      setHasMore(false);
    } finally {
      setIsLoading(false);
    }
  };

  // Count active filters
  const activeFilters: { label: string; param: string; value: string }[] = [];
  if (category) activeFilters.push({ label: heading?.replace(" Gifts", "") || category, param: "category", value: category });
  if (subcat) activeFilters.push({ label: subcat, param: "subcat", value: subcat });
  if (budget) activeFilters.push({ label: budget.replace(/-/g, " "), param: "budget", value: budget });
  if (sort) activeFilters.push({ label: `Sort: ${sort}`, param: "sort", value: sort });
  if (onSale === "1") activeFilters.push({ label: "On Sale", param: "onSale", value: "1" });
  if (newArrivals) activeFilters.push({ label: `New (${newArrivals})`, param: "newArrivals", value: newArrivals });
  if (personalizable === "1") activeFilters.push({ label: "Customizable", param: "personalizable", value: "1" });
  if (color) activeFilters.push({ label: color, param: "color", value: color });
  if (size) activeFilters.push({ label: `Size: ${size}`, param: "size", value: size });
  if (tag) activeFilters.push({ label: tag, param: "tag", value: tag });
  if (minRating) activeFilters.push({ label: `${minRating}+ stars`, param: "minRating", value: minRating });
  if (minPrice) activeFilters.push({ label: `Min KSh ${minPrice}`, param: "minPrice", value: minPrice });
  if (maxPrice) activeFilters.push({ label: `Max KSh ${maxPrice}`, param: "maxPrice", value: maxPrice });

  function removeFilter(param: string) {
    const url = new URL(window.location.href);
    url.searchParams.delete(param);
    // pathname + search only — an absolute URL makes Next treat it as external
    router.push(`${url.pathname}${url.search}`);
  }

  return (
    <section className="py-4 md:py-5">
      <div className="page-container-capped">
        {poolPickTarget && <PoolShopBanner target={poolPickTarget} draft={poolDraft} />}
        <h2 className="font-display font-bold text-brand-deep dark:text-white text-center mb-3 md:mb-4 animate-fade-in-up">
          {!hideHeading && (
            <span className="hidden md:block text-2xl xl:text-3xl">{heading || "All Gifts"}</span>
          )}
          <span className="block text-xs md:text-sm font-normal text-brand-muted dark:text-white/60 mt-1">
            Showing {products.length} of {totalCount} gifts
          </span>
        </h2>

        {/* Drinks subcategory pills */}
        {category === "drinks" && (
          <div className="hidden lg:flex flex-wrap items-center justify-center gap-2 mb-4 animate-fade-in-up" style={{ animationDelay: "100ms" }}>
            {[
              { name: "Wines", subcat: "wine" },
              { name: "Whiskies", subcat: "whisky" },
              { name: "Vodka", subcat: "vodka" },
              { name: "Gin", subcat: "gin" },
              { name: "Rum", subcat: "rum" },
              { name: "Champagne & Sparkling", subcat: "champagne" },
              { name: "Brandy & Cognac", subcat: "brandy" },
              { name: "Tequila", subcat: "tequila" },
              { name: "Liqueurs", subcat: "liqueur" },
              { name: "Ciders", subcat: "cider" },
              { name: "Spirits", subcat: "spirit" },
              { name: "Non-Alcoholic", subcat: "non-alcoholic" },
            ].map((g) => {
              const isActive = subcat?.toLowerCase() === g.subcat.toLowerCase();
              return (
                <button
                  key={g.name}
                  onClick={() => {
                    const url = new URL(window.location.href);
                    if (isActive) {
                      url.searchParams.delete("subcat");
                    } else {
                      url.searchParams.set("subcat", g.subcat);
                    }
                    router.push(`${url.pathname}${url.search}`);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] md:text-xs font-semibold rounded-full border transition-all shadow-sm hover:scale-105 ${
                    isActive
                      ? "bg-brand text-white border-brand shadow-brand/20"
                      : "bg-white text-brand-deep border-black/10 hover:border-brand/30 dark:bg-black/40 dark:text-white dark:border-white/20"
                  }`}
                >
                  {g.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Perfumes subcategory pills */}
        {category === "perfumes" && (
          <div className="hidden lg:flex flex-wrap items-center justify-center gap-2 mb-4 animate-fade-in-up" style={{ animationDelay: "100ms" }}>
            {[
              { name: "For Him", tag: "men" },
              { name: "For Her", tag: "women" },
              { name: "Unisex", tag: "unisex" },
              { name: "Arabic", tag: "arabic" },
              { name: "Niche", tag: "niche" },
              { name: "EDP", tag: "edp" },
              { name: "EDT", tag: "edt" },
              { name: "Gift Sets", tag: "gift-set" },
            ].map((g) => {
              const isActive = tag === g.tag;
              return (
                <button
                  key={g.tag}
                  onClick={() => {
                    const url = new URL(window.location.href);
                    if (isActive) {
                      url.searchParams.delete("tag");
                    } else {
                      url.searchParams.set("tag", g.tag);
                    }
                    router.push(`${url.pathname}${url.search}`);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] md:text-xs font-semibold rounded-full border transition-all shadow-sm hover:scale-105 ${
                    isActive
                      ? "bg-brand text-white border-brand shadow-brand/20"
                      : "bg-white text-brand-deep border-black/10 hover:border-brand/30 dark:bg-black/40 dark:text-white dark:border-white/20"
                  }`}
                >
                  {g.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Corporate subcategory pills */}
        {category === "corporate" && (
          <div className="hidden lg:flex flex-wrap items-center justify-center gap-2 mb-4 animate-fade-in-up" style={{ animationDelay: "100ms" }}>
            {[
              { name: "Gift Sets & Hampers", subcat: "hamper" },
              { name: "Awards & Plaques", subcat: "award" },
              { name: "Drinkware", subcat: "mug" },
              { name: "Stationery & Notebooks", subcat: "notebook" },
              { name: "Tech & Gadgets", subcat: "tech" },
              { name: "Bags", subcat: "bag" },
            ].map((g) => {
              const isActive = subcat?.toLowerCase() === g.subcat.toLowerCase();
              return (
                <button
                  key={g.name}
                  onClick={() => {
                    const url = new URL(window.location.href);
                    if (isActive) {
                      url.searchParams.delete("subcat");
                    } else {
                      url.searchParams.set("subcat", g.subcat);
                    }
                    router.push(`${url.pathname}${url.search}`);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] md:text-xs font-semibold rounded-full border transition-all shadow-sm hover:scale-105 ${
                    isActive
                      ? "bg-brand text-white border-brand shadow-brand/20"
                      : "bg-white text-brand-deep border-black/10 hover:border-brand/30 dark:bg-black/40 dark:text-white dark:border-white/20"
                  }`}
                >
                  {g.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Active filter chips */}
        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
            {activeFilters.map((f) => (
              <button
                key={f.param}
                onClick={() => removeFilter(f.param)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand/10 text-brand text-xs font-semibold rounded-full hover:bg-brand/20 transition-colors"
              >
                {f.label}
                <X className="w-3 h-3" />
              </button>
            ))}
            <button
              onClick={() => { router.push("/shop"); }}
              className="text-xs font-semibold text-brand-muted hover:text-brand underline transition-colors"
            >
              Clear all
            </button>
          </div>
        )}

        {!category && !budget && products.length === 0 ? null : (
          <CategorySuggestions category={category ?? ""} />
        )}

        {products.length === 0 ? (
          <div className="text-center py-16 max-w-md mx-auto">
            <PackageSearch className="w-14 h-14 mx-auto mb-4 text-brand-muted" aria-hidden="true" />
            <p className="font-display text-xl font-bold text-brand-deep dark:text-white mb-2">Nothing here yet!</p>
            <p className="text-sm text-brand-muted dark:text-white/65 leading-relaxed mb-6">
              We&apos;re working on getting more gifts for this category. In the meantime, our gifting squad is out there hunting for the perfect items. Check back soon — or browse something else while you wait!
            </p>
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 px-6 py-3 bg-brand text-white font-semibold rounded-2xl hover:bg-brand-dark transition-colors text-sm"
            >
              <Sparkles className="w-4 h-4" />
              Browse All Gifts
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
            {products.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                index={index}
                categorySlug={category}
                poolPickTarget={poolPickTarget}
                onPickForPool={handlePickProductForPool}
              />
            ))}
          </div>
        )}

        {hasMore && (
          <div className="text-center mt-10">
            <button
              onClick={loadMore}
              disabled={isLoading}
              className="px-8 py-3.5 bg-white border-2 border-brand text-brand font-bold rounded-2xl hover:bg-blush transition-colors disabled:opacity-50 inline-flex items-center gap-2"
            >
              {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              Load More Gifts
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
