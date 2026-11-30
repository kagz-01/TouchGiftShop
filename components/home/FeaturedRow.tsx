"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { Gift, Pause, Play } from "lucide-react";
import { formatKsh, cn } from "@/lib/utils";
import type { Product } from "@/lib/types";

interface FeaturedRowProps {
  title: string;
  subtitle?: string;
  products: Product[];
  viewAllHref?: string;
  viewAllLabel?: string;
  /** direction for automatic marquee scroll */
  marqueeDirection?: "left" | "right";
  /** tint the section background for chapter alternation */
  tint?: "warm" | "cool" | "none";
}

/** A single product card in the horizontal marquee.
 *  Calls onHover so the parent can freeze the whole track. */
function MarqueeCard({
  product,
  onHover,
}: {
  product: Product;
  onHover: (hovered: boolean) => void;
}) {
  return (
    <Link
      href={`/product/${product.id}`}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      className={cn(
        "group/card flex items-center gap-4 md:gap-5 p-3 md:p-4 pr-6",
        "card-theme rounded-[1.5rem]",
        "border border-surface-border hover:border-brand/40",
        "hover:-translate-y-1 hover:shadow-lg hover:ring-2 hover:ring-brand/20",
        "shrink-0 w-[300px] md:w-[380px] cursor-pointer",
        "transition-all duration-300",
        "focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none",
      )}
    >
      <div className="relative w-28 h-28 md:w-36 md:h-36 rounded-[1.2rem] overflow-hidden shrink-0 bg-blush shadow-inner">
        {product.image_url ? (
          <Image
            src={product.image_url}
            alt={product.name}
            fill
            sizes="(min-width: 768px) 144px, 112px"
            className="object-cover group-hover/card:scale-110 transition-transform duration-700 ease-out"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-warm">
            <Gift className="w-8 h-8 text-brand/40" />
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0 py-2 whitespace-normal">
        <h3 className="font-display font-bold text-base md:text-lg text-theme-heading leading-tight mb-2 group-hover/card:text-brand transition-colors line-clamp-2">
          {product.name}
        </h3>
        <p className="text-gold font-bold text-sm md:text-base">
          {formatKsh(product.price)}
        </p>
        <p className="text-xs text-brand-muted opacity-0 group-hover/card:opacity-100 transition-opacity duration-200 mt-1">
          View product →
        </p>
      </div>
    </Link>
  );
}

export default function FeaturedRow({
  title,
  subtitle,
  products,
  viewAllHref,
  viewAllLabel = "View all",
  marqueeDirection,
  tint = "none",
}: FeaturedRowProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [cardHovered, setCardHovered] = useState(false);

  // IntersectionObserver for reveal
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.unobserve(el);
        }
      },
      { threshold: 0.08 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const handleCardHover = useCallback((hovered: boolean) => {
    setCardHovered(hovered);
  }, []);

  if (products.length === 0) return null;

  const paused = isPaused || cardHovered;

  const tintClass =
    tint === "warm"
      ? "bg-blush/30 dark:bg-brand/10"
      : tint === "cool"
      ? "bg-surface-secondary dark:bg-white/5"
      : "";

  return (
    <section
      ref={sectionRef}
      className={cn(
        "p-6 md:p-8 shape-premium-card border border-surface-border shadow-sm mb-6 transition-colors relative",
        tintClass
      )}
      aria-label={title}
    >
      {/* Header — slides in from left */}
      <div
        className="flex items-center justify-between mb-6 md:mb-8"
        style={{
          transitionProperty: "opacity, transform",
          transitionDuration: "500ms",
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
          opacity: visible ? 1 : 0,
          transform: visible ? "translateX(0)" : "translateX(-18px)",
        }}
      >
        <div>
          <h2 className="font-display text-xl md:text-3xl font-bold">{title}</h2>
          {subtitle && (
            <p className="text-sm text-brand-muted dark:text-white/70 mt-1">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {marqueeDirection && (
            <button
              type="button"
              onClick={() => setIsPaused((prev) => !prev)}
              aria-label={isPaused ? `Play ${title} carousel` : `Pause ${title} carousel`}
              className="p-2 rounded-full border border-surface-border bg-white dark:bg-white/[0.06] text-theme-body hover:text-brand transition-colors shadow-sm"
              title={isPaused ? "Resume" : "Pause"}
            >
              {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          )}
          {viewAllHref && (
            <Link
              href={viewAllHref}
              className="text-xs font-semibold text-brand hover:text-gold transition-colors bg-white dark:bg-white/[0.06] px-4 py-2 shape-premium-button border border-surface-border shadow-sm hover:shadow-md"
            >
              {viewAllLabel} →
            </Link>
          )}
        </div>
      </div>

      {/* Paused indicator — floats at the top-centre of the strip */}
      {marqueeDirection && paused && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 bg-brand/90 text-white text-[10px] font-semibold px-2.5 py-1 rounded-full shadow pointer-events-none select-none">
          <Pause className="w-2.5 h-2.5" />
          paused — click to visit
        </div>
      )}

      {/* Product strip */}
      <div className="relative overflow-x-hidden w-[calc(100%+3rem)] md:w-[calc(100%+4rem)] -ml-6 md:-ml-8 px-6 md:px-8 [mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)]">
        <div
          className={cn(
            "flex gap-4 md:gap-5 pb-4",
            marqueeDirection
              ? cn(
                  "w-max whitespace-nowrap",
                  marqueeDirection === "right" ? "animate-marquee-reverse" : "animate-marquee",
                  paused && "[animation-play-state:paused]"
                )
              : "w-full overflow-x-auto scrollbar-hide"
          )}
        >
          {(marqueeDirection ? [...products, ...products] : products).map((product, i) =>
            marqueeDirection ? (
              <MarqueeCard
                key={`${product.id}-${i}`}
                product={product}
                onHover={handleCardHover}
              />
            ) : (
              <Link
                key={`${product.id}-${i}`}
                href={`/product/${product.id}`}
                className="group/card flex items-center gap-4 md:gap-5 p-3 md:p-4 pr-6 card-theme rounded-[1.5rem] hover:-translate-y-1 shrink-0 w-[300px] md:w-[380px] focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none transition-all duration-300"
                style={{
                  transitionDelay: `${80 + i * 60}ms`,
                  opacity: visible ? 1 : 0,
                  transform: visible ? "translateY(0)" : "translateY(22px)",
                }}
              >
                <div className="relative w-28 h-28 md:w-36 md:h-36 rounded-[1.2rem] overflow-hidden shrink-0 bg-blush shadow-inner">
                  {product.image_url ? (
                    <Image
                      src={product.image_url}
                      alt={product.name}
                      fill
                      sizes="(min-width: 768px) 144px, 112px"
                      className="object-cover group-hover/card:scale-110 transition-transform duration-700 ease-out"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-warm">
                      <Gift className="w-8 h-8 text-brand/40" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0 py-2 whitespace-normal">
                  <h3 className="font-display font-bold text-base md:text-lg text-theme-heading leading-tight mb-2 group-hover/card:text-brand transition-colors line-clamp-2">
                    {product.name}
                  </h3>
                  <p className="text-gold font-bold text-sm md:text-base">{formatKsh(product.price)}</p>
                </div>
              </Link>
            )
          )}
        </div>
      </div>
    </section>
  );
}
