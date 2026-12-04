"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ShoppingBag, Check, Flower2, Gift, Sparkles, Apple } from "lucide-react";
import { cn, formatKsh } from "@/lib/utils";
import { useCart } from "@/lib/cart";
import type { Product } from "@/lib/types";

interface DepartmentTab {
  id: string;
  label: string;
  href: string;
  ctaLabel: string;
  subtitle: string;
  products: Product[];
}

interface BoutiqueShowcaseProps {
  flowers: Product[];
  giftSets: Product[];
  perfumes: Product[];
  fruits: Product[];
  perfumeCount?: number;
  perfumeFrom?: number;
  hampersTitle?: string;
  fruitsTitle?: string;
  perfumesTitle?: string;
  showFruits?: boolean;
}

function QuickBuyCard({
  product,
  featured = false,
  portrait = false,
}: {
  product: Product;
  featured?: boolean;
  portrait?: boolean;
}) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  const hasSale = product.sale_price && product.sale_price < product.price;
  const hasColors = Boolean(product.color_variants?.length);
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
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  }

  return (
    <div
      className={cn(
        "group relative rounded-2xl border border-surface-border bg-white dark:bg-white/[0.04] overflow-hidden shadow-sm hover:shadow-card hover:border-brand/30 transition-all duration-300 flex flex-col",
        featured && "h-full"
      )}
    >
      <div
        className={cn(
          "relative bg-white overflow-hidden",
          portrait ? "aspect-[4/5]" : "aspect-square",
          featured && "lg:flex-1"
        )}
      >
        <Link href={`/product/${product.slug || product.id}`} className="block w-full h-full">
          <Image
            src={product.image_url || "/placeholder.svg"}
            alt={product.name}
            fill
            sizes={featured ? "(max-width: 1024px) 100vw, 40vw" : "(max-width: 768px) 50vw, 22vw"}
            className={cn(
              "transition-transform duration-500 group-hover:scale-[1.03]",
              portrait ? "object-cover" : "object-contain"
            )}
            unoptimized
          />
        </Link>

        {hasSale && (
          <span className="absolute top-3 left-3 bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm pointer-events-none">
            SALE
          </span>
        )}

        {canQuickAdd && (
          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label={`Quick add ${product.name} to cart`}
            title={added ? "Added to cart" : "Quick add to cart"}
            className={cn(
              "absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full font-bold text-xs shadow-md border transition-all active:scale-95",
              featured ? "px-3.5 py-2" : "w-9 h-9 justify-center",
              added
                ? "bg-emerald-600 border-emerald-600 text-white"
                : "bg-white/95 dark:bg-zinc-900/95 border-black/10 dark:border-white/15 text-brand hover:bg-brand hover:text-white hover:border-brand"
            )}
          >
            {added ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
            {featured && <span>{added ? "Added" : "Quick Add"}</span>}
          </button>
        )}
      </div>

      <Link href={`/product/${product.slug || product.id}`} className="p-3.5 sm:p-4 flex flex-col gap-1">
        <h3
          className={cn(
            "font-display font-semibold text-theme-heading leading-snug line-clamp-2 group-hover:text-brand transition-colors",
            featured ? "text-base sm:text-lg" : "text-sm"
          )}
        >
          {product.name}
        </h3>
        <div className="flex items-center gap-2 mt-0.5">
          {hasSale ? (
            <>
              <span className="text-red-500 font-bold text-sm sm:text-base">
                {formatKsh(product.sale_price!)}
              </span>
              <span className="text-xs line-through opacity-55 text-theme-body">
                {formatKsh(product.price)}
              </span>
            </>
          ) : (
            <span className="text-gold font-bold text-sm sm:text-base">
              {formatKsh(product.price)}
            </span>
          )}
        </div>
      </Link>
    </div>
  );
}

export default function BoutiqueShowcase({
  flowers,
  giftSets,
  perfumes,
  fruits,
  perfumeCount = 0,
  perfumeFrom = 0,
  hampersTitle = "Gift Sets & Hampers",
  fruitsTitle = "Fresh From The Orchard",
  perfumesTitle = "Designer Fragrances",
  showFruits = true,
}: BoutiqueShowcaseProps) {
  const departments: DepartmentTab[] = [
    ...(giftSets.length > 0
      ? [
          {
            id: "gift-sets",
            label: hampersTitle,
            href: "/shop?category=gift-sets",
            ctaLabel: "All hampers",
            subtitle: "Ready-wrapped luxury keepsake boxes with satin ribbon and card.",
            products: giftSets.slice(0, 4),
          },
        ]
      : []),
    ...(perfumes.length > 0
      ? [
          {
            id: "perfumes",
            label: perfumesTitle,
            href: "/shop?category=perfumes",
            ctaLabel: "All fragrances",
            subtitle:
              perfumeCount > 0 && perfumeFrom > 0
                ? `${perfumeCount} authentic scents, starting from ${formatKsh(perfumeFrom)}`
                : "Authentic designer and niche fragrances.",
            products: perfumes.slice(0, 4),
          },
        ]
      : []),
    ...(showFruits && fruits.length > 0
      ? [
          {
            id: "fruits",
            label: fruitsTitle,
            href: "/shop?category=fruits",
            ctaLabel: "Shop fresh fruits",
            subtitle: `${fruits.length} sun-ripened baskets & exotic varieties packed today.`,
            products: fruits.slice(0, 4),
          },
        ]
      : []),
  ];

  const [activeDeptId, setActiveDeptId] = useState(departments[0]?.id ?? "gift-sets");
  const activeDept = departments.find((d) => d.id === activeDeptId) ?? departments[0];

  const leadFlower = flowers[0];
  const sideFlowers = flowers.slice(1, 5);

  const tabIcons: Record<string, typeof Gift> = {
    "gift-sets": Gift,
    perfumes: Sparkles,
    fruits: Apple,
  };

  return (
    <div className="space-y-12 py-8 md:py-12">
      {/* ── PART A: Editorial Bento — Fresh Flowers ── */}
      {flowers.length > 0 && (
        <section className="page-container-capped" aria-label="Fresh Flowers Showcase">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-brand mb-2">
                <Flower2 className="w-3.5 h-3.5" />
                Nairobi Florist Table
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-theme-heading">
                Fresh Flowers &amp; Bouquets
              </h2>
              <p className="text-sm text-theme-body mt-1">
                Hand-tied stems photographed cleanly — zero cropping, delivered same-day.
              </p>
            </div>
            <Link
              href="/shop?category=flowers"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:text-gold bg-white dark:bg-white/[0.06] px-4 py-2.5 rounded-full border border-surface-border shadow-sm self-start sm:self-auto transition-colors"
            >
              Shop all bouquets →
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {leadFlower && (
              <div className="lg:col-span-5">
                <QuickBuyCard product={leadFlower} featured portrait />
              </div>
            )}
            <div className="lg:col-span-7 grid grid-cols-2 gap-4">
              {sideFlowers.map((flower) => (
                <QuickBuyCard key={flower.id} product={flower} portrait />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── PART B: Tabbed Curated Collections (Replaces 3 stacked marquee belts) ── */}
      {activeDept && (
        <section className="page-container-capped" aria-label="Curated Collections">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1" role="tablist" aria-label="Collection tabs">
              {departments.map((dept) => {
                const Icon = tabIcons[dept.id] ?? Gift;
                const isActive = dept.id === activeDept.id;
                return (
                  <button
                    key={dept.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveDeptId(dept.id)}
                    className={cn(
                      "inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-all border shrink-0",
                      isActive
                        ? "bg-brand border-brand text-white shadow-ribbon"
                        : "bg-white dark:bg-white/[0.05] border-surface-border text-theme-heading hover:border-brand/40 hover:text-brand"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {dept.label}
                  </button>
                );
              })}
            </div>

            <Link
              href={activeDept.href}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:text-gold transition-colors self-start md:self-auto"
            >
              {activeDept.ctaLabel} →
            </Link>
          </div>

          <p className="text-sm text-theme-body mb-5">{activeDept.subtitle}</p>

          <div
            key={activeDept.id}
            className="grid grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in"
          >
            {activeDept.products.map((product) => (
              <QuickBuyCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
