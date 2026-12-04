"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { ShoppingBag, Check, Pause, Play, Sparkles } from "lucide-react";
import { cn, formatKsh } from "@/lib/utils";
import { useCart } from "@/lib/cart";
import type { Product } from "@/lib/types";

export interface BentoCategorySlide {
  slug: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  href: string;
  ctaLabel: string;
  fullBleed?: boolean;
  products: Product[];
}

function QuickBuyCard({
  product,
  featured = false,
  fullBleed = false,
}: {
  product: Product;
  featured?: boolean;
  fullBleed?: boolean;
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
      {/* Locked 4:5 container prevents vertical page jumps when auto-rotating across categories */}
      <div
        className={cn(
          "relative bg-white overflow-hidden aspect-[4/5]",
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
              fullBleed ? "object-cover" : "object-contain p-2"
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
  slides,
}: {
  slides: BentoCategorySlide[];
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [inView, setInView] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [manualPaused, setManualPaused] = useState(false);

  // Only advance the timer when the bento is actually in the viewport.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || slides.length <= 1) return;
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [slides.length]);

  const paused = manualPaused || isHovered || !inView || slides.length <= 1;

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, [paused, slides.length]);

  if (!slides.length) return null;

  const activeSlide = slides[activeIdx % slides.length];
  const leadProduct = activeSlide.products[0];
  const gridProducts = activeSlide.products.slice(1, 5);
  // Rotate between 3 pure-CSS bento compositions so each category shift feels fresh.
  const layoutVariant = activeIdx % 3;

  return (
    <section
      ref={sectionRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={() => setIsHovered(false)}
      className="page-container-capped py-8 md:py-12"
      aria-label="Category Bento Spotlight"
    >
      {/* Header + CTA + lightweight category switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div key={activeSlide.slug} className="animate-fade-in">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-brand mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            {activeSlide.eyebrow}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-theme-heading">
            {activeSlide.title}
          </h2>
          <p className="text-sm text-theme-body mt-1 max-w-xl">
            {activeSlide.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          {slides.length > 1 && (
            <button
              type="button"
              onClick={() => setManualPaused((p) => !p)}
              aria-label={manualPaused ? "Resume category rotation" : "Pause category rotation"}
              title={manualPaused ? "Resume rotation" : "Pause rotation"}
              className="p-2.5 rounded-full border border-surface-border bg-white dark:bg-white/[0.06] text-theme-heading hover:border-brand hover:text-brand transition-colors shadow-sm"
            >
              {manualPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          )}
          <Link
            href={activeSlide.href}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:text-gold bg-white dark:bg-white/[0.06] px-4 py-2.5 rounded-full border border-surface-border shadow-sm transition-colors"
          >
            {activeSlide.ctaLabel} →
          </Link>
        </div>
      </div>

      {/* Category pill bar with slim animated progress line on the active pill */}
      {slides.length > 1 && (
        <div
          className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-4"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          role="tablist"
          aria-label="Spotlight categories"
        >
          {slides.map((slide, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={slide.slug}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveIdx(idx)}
                className={cn(
                  "relative overflow-hidden px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all shrink-0",
                  isActive
                    ? "bg-brand text-white border-brand shadow-sm"
                    : "bg-white dark:bg-white/[0.05] text-theme-body border-surface-border hover:border-brand/40 hover:text-brand"
                )}
              >
                <span>{slide.title}</span>
                {isActive && !paused && (
                  <span
                    key={`bar-${slide.slug}-${activeIdx}`}
                    className="absolute bottom-0 left-0 h-[2px] bg-gold animate-[grow-width_5.5s_linear_forwards]"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Bento composition — shifts smoothly across 3 asymmetric grid layouts */}
      {layoutVariant === 2 ? (
        <div
          key={`${activeSlide.slug}-v2`}
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-fade-in"
        >
          <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-4 lg:order-1">
            {gridProducts.slice(0, 2).map((product) => (
              <QuickBuyCard key={product.id} product={product} fullBleed={activeSlide.fullBleed} />
            ))}
          </div>
          {leadProduct && (
            <div className="lg:col-span-4 lg:order-2">
              <QuickBuyCard product={leadProduct} featured fullBleed={activeSlide.fullBleed} />
            </div>
          )}
          <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-4 lg:order-3">
            {gridProducts.slice(2, 4).map((product) => (
              <QuickBuyCard key={product.id} product={product} fullBleed={activeSlide.fullBleed} />
            ))}
          </div>
        </div>
      ) : (
        <div
          key={`${activeSlide.slug}-v${layoutVariant}`}
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-fade-in"
        >
          {leadProduct && (
            <div className={cn("lg:col-span-5", layoutVariant === 1 ? "lg:order-2" : "lg:order-1")}>
              <QuickBuyCard product={leadProduct} featured fullBleed={activeSlide.fullBleed} />
            </div>
          )}
          <div
            className={cn(
              "lg:col-span-7 grid grid-cols-2 gap-4",
              layoutVariant === 1 ? "lg:order-1" : "lg:order-2"
            )}
          >
            {gridProducts.map((product) => (
              <QuickBuyCard key={product.id} product={product} fullBleed={activeSlide.fullBleed} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
