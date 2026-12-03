"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Gift, Pause, Play } from "lucide-react";
import { formatKsh, cn } from "@/lib/utils";
import type { Product } from "@/lib/types";

interface ColumnConfig {
  title: string;
  viewAllHref: string;
  products: Product[];
  /** "down" = normal, "up" = reverse */
  direction: "down" | "up";
  speed?: number; // seconds for one full loop, default 60
}

interface VerticalProductColumnsProps {
  columns: ColumnConfig[];
  /** Height of the scrolling viewport in px */
  height?: number;
  sectionTitle?: string;
  /** Small gold label above the title */
  sectionEyebrow?: string;
  /** One-line supporting copy under the title */
  sectionSub?: string;
}

/** A single product card — always a real <Link> so it's keyboard-navigable
 *  and clickable even while the marquee is running. */
function ProductCard({
  product,
  onHover,
  lazy = false,
}: {
  product: Product;
  onHover: (hovered: boolean) => void;
  lazy?: boolean;
}) {
  return (
    <Link
      href={`/product/${product.slug || product.id}`}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      className={cn(
        "group/card flex items-center gap-4 md:gap-5 p-3 md:p-4 pr-6",
        "card-theme border border-surface-border",
        "hover:border-brand/40 rounded-[1.5rem]",
        // Lift + ring on hover so user knows it paused for them
        "hover:-translate-y-1 hover:shadow-lg hover:ring-2 hover:ring-brand/20",
        "w-full shrink-0 cursor-pointer",
        "transition-all duration-300",
        "focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none",
      )}
    >
      {/* Image */}
      <div className="relative w-28 h-28 md:w-36 md:h-36 rounded-[1.2rem] overflow-hidden shrink-0 card-theme shadow-inner">
        {product.image_url ? (
          <Image
            src={product.image_url}
            alt={product.name}
            fill
            sizes="(min-width: 768px) 144px, 112px"
            loading={lazy ? "lazy" : "eager"}
            decoding="async"
            className="object-cover group-hover/card:scale-110 transition-transform duration-700 ease-out"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Gift className="w-8 h-8 text-brand/30" />
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0 py-2">
        <h3 className="font-display font-bold text-base md:text-lg text-theme-heading leading-tight mb-2 group-hover/card:text-brand transition-colors line-clamp-2">
          {product.name}
        </h3>
        <p className="text-gold font-bold text-sm md:text-base">
          {formatKsh(product.price)}
        </p>
        {/* Subtle "tap to view" hint on hover */}
        <p className="text-xs text-brand-muted opacity-0 group-hover/card:opacity-100 transition-opacity duration-200 mt-1">
          View product →
        </p>
      </div>
    </Link>
  );
}

/** One scrolling column — pauses on hover of any card or the column itself */
function ScrollingColumn({
  col,
  height,
  globalPaused,
}: {
  col: ColumnConfig;
  height: number;
  globalPaused: boolean;
}) {
  const [cardHovered, setCardHovered] = useState(false);
  const [colHovered, setColHovered] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);

  const paused = globalPaused || colHovered || cardHovered;
  const speed = col.speed ?? 60;
  // Cap each column at 6 distinct products (12 looped) to cut SSR DOM nodes
  // and image decode overhead in half while keeping seamless infinite motion.
  const baseItems = col.products.slice(0, 6);
  const loopItems = [...baseItems, ...baseItems];
  const animClass =
    col.direction === "up"
      ? "animate-marquee-vertical-reverse"
      : "animate-marquee-vertical";

  return (
    <div
      className="flex flex-col gap-4 card-theme shape-premium-card p-5 md:p-6"
      onMouseEnter={() => setColHovered(true)}
      onMouseLeave={() => setColHovered(false)}
    >
      {/* Column header */}
      <div className="flex items-center justify-between">
        <span className="font-display font-bold text-base md:text-lg text-theme-heading">
          {col.title}
        </span>
        <Link
          href={col.viewAllHref}
          className="text-xs font-semibold text-theme-accent hover:text-gold transition-colors card-theme px-3 py-1.5 shape-premium-button border border-surface-border shadow-sm hover:shadow-md"
        >
          See all →
        </Link>
      </div>

      {/* Scrolling viewport */}
      <div
        className="relative overflow-hidden -mx-2 px-2"
        style={{ height, contain: "layout paint" }}
      >
        {/* Top + bottom fade masks */}
        <div className="absolute top-0 inset-x-0 h-10 bg-gradient-to-b from-white/60 dark:from-black/30 to-transparent z-10 pointer-events-none" />
        <div className="absolute bottom-0 inset-x-0 h-10 bg-gradient-to-t from-white/60 dark:from-black/30 to-transparent z-10 pointer-events-none" />

        {/* Paused indicator pill */}
        {paused && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 bg-brand/90 text-white text-[10px] font-semibold px-2.5 py-1 rounded-full shadow pointer-events-none select-none">
            <Pause className="w-2.5 h-2.5" />
            paused
          </div>
        )}

        {/* Marquee track — pointer-events-none so the track itself never
            blocks clicks; each card has pointer-events-auto via its own tag */}
        <div
          ref={trackRef}
          className={cn(
            `flex flex-col gap-3 ${animClass}`,
            // pause when any of: global, col-hovered, card-hovered
            paused && "[animation-play-state:paused]",
          )}
          style={{ animationDuration: `${speed}s`, willChange: "transform" }}
          aria-hidden="true"
        >
          {loopItems.map((product, i) => (
            <ProductCard
              key={`${product.id}-${i}`}
              product={product}
              onHover={setCardHovered}
              lazy={i >= baseItems.length || i >= 3}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function VerticalProductColumns({
  columns,
  height = 560,
  sectionTitle,
  sectionEyebrow,
  sectionSub,
}: VerticalProductColumnsProps) {
  const [isPaused, setIsPaused] = useState(false);

  return (
    <section
      className="py-8 md:py-10 section-theme-a relative overflow-hidden"
      aria-label="Curated Product Showcase"
    >
      {/* Subtle warm gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-blush/20 via-transparent to-blush/10 pointer-events-none" />

      <div className="w-full px-6 sm:px-8 md:px-12 lg:px-16 xl:px-20 relative z-10">
        {/* Section heading */}
        {sectionTitle && (
          <div className="text-center mb-8 relative">
            {sectionEyebrow && (
              <p className="text-gold font-bold text-xs uppercase tracking-[0.2em] mb-3">
                {sectionEyebrow}
              </p>
            )}
            <h2 className="font-display text-2xl md:text-3xl font-bold leading-tight text-theme-heading">
              {sectionTitle}
            </h2>
            {sectionSub && (
              <p className="text-theme-body text-base md:text-lg italic mt-3">
                {sectionSub}
              </p>
            )}

            {/* Global pause / play button */}
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setIsPaused((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs text-theme-body hover:text-brand px-3 py-1.5 rounded-full border border-surface-border bg-white dark:bg-white/[0.06] transition-colors"
                aria-label={
                  isPaused ? "Play columns animation" : "Pause columns animation"
                }
              >
                {isPaused ? (
                  <Play className="w-3 h-3" />
                ) : (
                  <Pause className="w-3 h-3" />
                )}
                <span>{isPaused ? "Resume" : "Pause"}</span>
              </button>
            </div>
          </div>
        )}

        {/* Responsive column grid — renders synchronously in SSR so products never wait on hydration */}
        <div className="grid gap-5 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
          {columns.map((col, colIdx) => (
            <ScrollingColumn
              key={colIdx}
              col={col}
              height={height}
              globalPaused={isPaused}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
