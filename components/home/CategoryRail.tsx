"use client";

import { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type CategoryTileData = {
  slug: string;
  name: string;
  count: number;
  heroImage: string | null;
  heroName: string;
  href?: string;
  badge?: string;
  is18Plus?: boolean;
};

function Tile({ tile }: { tile: CategoryTileData }) {
  return (
    <Link
      href={tile.href ?? `/shop?category=${tile.slug}`}
      className={cn(
        "group/tile snap-start relative w-[185px] sm:w-[220px] shrink-0 overflow-hidden rounded-[1.5rem]",
        "border border-surface-border card-theme transition-all duration-300",
        "hover:-translate-y-1.5 hover:shadow-card-hover hover:border-brand/30",
        "focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none",
        "cursor-pointer"
      )}
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-gradient-to-br from-brand/10 to-brand/20">
        {tile.heroImage ? (
          <img
            src={tile.heroImage}
            alt={tile.heroName || tile.name}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover group-hover/tile:scale-105 transition-transform duration-500 ease-out"
          />
        ) : null}

        {tile.is18Plus && (
          <div className="absolute top-3 right-3 z-10 px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-[12px] font-bold text-amber-400 border border-amber-400/40">
            18+ Only
          </div>
        )}
        {tile.badge && !tile.is18Plus && (
          <div className="absolute top-3 right-3 z-10 px-2.5 py-0.5 rounded-full bg-brand/85 backdrop-blur-md text-[12px] font-bold text-white border border-white/20">
            {tile.badge}
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

        <div className="absolute bottom-0 inset-x-0 p-4">
          <p className="font-display font-bold text-base sm:text-lg text-white leading-tight mb-1 group-hover/tile:text-gold transition-colors">
            {tile.name}
          </p>
          <p className="text-xs text-white/75">
            {tile.count} {tile.count === 1 ? "gift" : "gifts"}
          </p>
        </div>
      </div>
    </Link>
  );
}

export default function CategoryRail({
  tiles,
  totalCount,
}: {
  tiles: CategoryTileData[];
  totalCount: number;
}) {
  const railRef = useRef<HTMLDivElement>(null);

  if (!tiles.length) return null;

  function step(dir: -1 | 1) {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 480, behavior: "smooth" });
  }

  return (
    <section className="py-10 md:py-12 section-theme-a relative" aria-label="Gifting Categories">
      <div className="page-container-capped">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-brand font-bold text-xs uppercase tracking-[0.2em] mb-2">
              Browse by department
            </p>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-theme-heading heading-elegant">
              Start straight from the shelf.
            </h2>
            <p className="text-theme-body text-sm md:text-base mt-1.5 max-w-lg">
              {totalCount.toLocaleString()} curated gifts across {tiles.length} departments. Click any shelf — no chasing moving tiles.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Scroll categories left"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full border border-surface-border bg-white dark:bg-white/[0.06] text-theme-heading hover:border-brand hover:text-brand transition-colors shadow-sm"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Scroll categories right"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full border border-surface-border bg-white dark:bg-white/[0.06] text-theme-heading hover:border-brand hover:text-brand transition-colors shadow-sm"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:text-gold transition-colors bg-white dark:bg-white/[0.06] px-4 py-2.5 rounded-full border border-surface-border shadow-sm"
            >
              All categories →
            </Link>
          </div>
        </div>

        <div
          ref={railRef}
          className="flex gap-3.5 sm:gap-4 overflow-x-auto scrollbar-hide snap-x snap-mandatory pb-2 -mx-1 px-1"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {tiles.map((tile) => (
            <Tile key={tile.slug} tile={tile} />
          ))}
        </div>
      </div>
    </section>
  );
}
