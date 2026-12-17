"use client";

import { useState, useEffect, useRef, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { categoryIcon, categoryActiveStyle } from "@/components/shop/CategoryIcons";
import { useShopCategories } from "@/components/shop/useShopCategories";
import { getSubFilters } from "@/components/shop/subfilter-registry";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { AnimatePresence, motion } from "framer-motion";
import {
  SORT_OPTIONS,
  BUDGET_PRESETS,
  buildCategoryTabs,
} from "@/components/shop/filter-constants";
import {
  ArrowUpDown,
  SlidersHorizontal,
  Star,
  Percent,
  Tag,
  X,
  Check,
  ChevronDown,
} from "lucide-react";

function useShopParamNav() {
  const router = useRouter();
  const searchParams = useSearchParams()!;
  const [isPending, startTransition] = useTransition();

  function pushParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "") params.delete(k);
      else params.set(k, v);
    }
    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/shop?${qs}` : "/shop");
    });
  }

  function toggleParam(key: string, value: string) {
    const current = searchParams.get(key);
    pushParams({ [key]: current === value ? null : value });
  }

  return { searchParams, pushParams, toggleParam, isPending };
}

/* ── Bottom sheet primitive ────────────────────────────────────────────────── */

function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const fadeVariants = reduced
    ? { hidden: {}, show: {} }
    : { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.2 } } };
  const panelVariants = reduced
    ? { hidden: {}, show: {} }
    : {
        hidden: { y: 20, opacity: 0 },
        show: { y: 0, opacity: 1, transition: { type: "spring" as const, stiffness: 340, damping: 30 } },
      };
  const listVariants = reduced
    ? { hidden: {}, show: {} }
    : { hidden: {}, show: { transition: { staggerChildren: 0.04 } } };

  // Dismiss the sheet on Escape, matching the mobile top bar's menu.
  useEffect(() => {
    if (!open || reduced) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, reduced]);

  if (!open) return null;

  const overlay = (
    <motion.div
      style={{ pointerEvents: open ? "auto" : "none" }}
      className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-sm"
      onClick={onClose}
      aria-hidden="true"
      initial="hidden"
      animate="show"
      exit="hidden"
      variants={fadeVariants}
    />
  );

  const panel = (
    <motion.div
      role="dialog"
      aria-label={title}
      className="fixed left-0 right-0 bottom-0 z-[70] max-h-[78vh] flex flex-col bg-white dark:bg-[#12121a] border-t border-gray-100 dark:border-white/8 rounded-t-3xl shadow-[0_-24px_48px_rgba(0,0,0,0.18)]"
      initial={reduced ? "show" : "hidden"}
      animate="show"
      exit="hidden"
      variants={panelVariants}
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-white/8">
        <h2 className="font-display font-bold text-lg">{title}</h2>
        <button
          onClick={onClose}
          aria-label="Close"
          className="p-2 -mr-2 text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="overflow-y-auto px-5 py-4 pb-8">
        <motion.div
          className="space-y-1"
          initial={reduced ? "show" : "hidden"}
          animate="show"
          exit="hidden"
          variants={listVariants}
        >
          {children}
        </motion.div>
      </div>
    </motion.div>
  );

  return createPortal(
    <>
      {reduced ? (open ? overlay : null) : (
        <AnimatePresence>{open && overlay}</AnimatePresence>
      )}
      {reduced ? (open ? panel : null) : (
        <AnimatePresence>{open && panel}</AnimatePresence>
      )}
    </>,
    document.body
  );
}

function SheetOption({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <motion.button
      role="menuitem"
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      className={cn(
        "w-full flex items-center justify-between px-4 py-3 min-h-[44px] rounded-xl text-sm font-semibold transition-colors",
        active
          ? "bg-gradient-brand text-white shadow-ribbon"
          : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5"
      )}
    >
      {label}
      {active && <Check className="w-4 h-4" />}
    </motion.button>
  );
}

function BarChip({
  active,
  activeClassName,
  className,
  children,
  staggerDelay,
  ...props
}: {
  active?: boolean;
  activeClassName?: string;
  className?: string;
  children: React.ReactNode;
  staggerDelay?: number;
} & Omit<
    React.ComponentProps<"button">,
    | "onAnimationEnd"
    | "onAnimationIteration"
    | "onAnimationStart"
    | "onDrag"
    | "onDragEnd"
    | "onDragEnter"
    | "onDragExit"
    | "onDragLeave"
    | "onDragOver"
    | "onDragStart"
    | "onDrop"
  >) {
  const reduced = useReducedMotion();
  const variants = reduced
    ? { hidden: {}, show: {} }
    : {
        hidden: { opacity: 0, y: 6 },
        show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 22, delay: staggerDelay ?? 0 } },
      };
  return (
    <motion.button
      initial={reduced ? undefined : "hidden"}
      animate={reduced ? undefined : "show"}
      variants={variants}
      {...props}
      className={cn(
        "shrink-0 flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-full text-xs font-bold whitespace-nowrap transition-all duration-200 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand",
        active
          ? activeClassName ?? "bg-gradient-brand text-white shadow-[0_0_14px_rgba(155,27,90,0.4)]"
          : "bg-gray-100/80 dark:bg-white/[0.06] text-brand-muted hover:text-brand hover:bg-brand/5 hover:-translate-y-0.5",
        className
      )}
    >
      {children}
    </motion.button>
  );
}

/* ── Top refine rail — universal filters (Sort/Budget/On Sale/New/Custom) ────
   Category sub-types are NOT here: tapping a bottom category chip drops down
/* ── Top Sticky Category + Refine Rail (Mobile & Tablet) ────────────────────
   Puts 1-tap category browsing, contextual sub-filters, Sort, and unified
   Filters directly inside the sticky shop header so products appear right away
   with zero bottom-bar clutter or interrupting picker dialogs. */

type SheetKind = "sort" | "filters" | null;

export function ShopRefineRail() {
  const { searchParams, pushParams, toggleParam, isPending } = useShopParamNav();
  const categories = useShopCategories();
  const catRowRef = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [customMin, setCustomMin] = useState("");
  const [customMax, setCustomMax] = useState("");
  const [pendingCategory, setPendingCategory] = useState<string | null>(null);

  const activeCategory = searchParams.get("category") ?? "";
  useEffect(() => {
    setPendingCategory(null);
  }, [activeCategory]);
  const effectiveCategory = pendingCategory !== null ? pendingCategory : activeCategory;
  const activeSubValue = searchParams.get("subcat") || searchParams.get("tag") || "";
  const activeSort = searchParams.get("sort") ?? "";
  const activeOnSale = searchParams.get("onSale") ?? "";
  const activePersonalizable = searchParams.get("personalizable") ?? "";
  const activeNew = searchParams.get("newArrivals") ?? "";
  const activeMinPrice = searchParams.get("minPrice") ?? "";
  const activeMaxPrice = searchParams.get("maxPrice") ?? "";
  const activeMinRating = searchParams.get("minRating") ?? "";

  const tabs = buildCategoryTabs(categories);
  const activeTab = tabs.find((t) => t.slug === activeCategory);
  const activeSubs = activeCategory ? getSubFilters(activeCategory) : [];

  const hasPriceFilter = Boolean(activeMinPrice || activeMaxPrice);
  const sortLabel = activeSort
    ? SORT_OPTIONS.find((o) => o.value === activeSort)?.label ?? "Sort"
    : "Sort";

  const activeFilterCount =
    (hasPriceFilter ? 1 : 0) +
    (activeOnSale === "1" ? 1 : 0) +
    (activePersonalizable === "1" ? 1 : 0) +
    (activeNew ? 1 : 0) +
    (activeMinRating ? 1 : 0);

  // Keep the selected category chip visible without manual scrolling.
  useEffect(() => {
    const row = catRowRef.current;
    if (!row) return;
    const el = row.querySelector<HTMLElement>('[data-active="true"]');
    el?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [activeCategory]);

  function isPresetActive(min: number, max: number | null) {
    const curMin = activeMinPrice ? Number(activeMinPrice) : 0;
    const curMax = activeMaxPrice ? Number(activeMaxPrice) : null;
    return curMin === min && curMax === max;
  }

  return (
    <div
      className="border-t"
      style={{ background: "var(--surface)", borderColor: "var(--surface-border)" }}
    >
      {/* Row 1: 1-tap category strip */}
      <div
        ref={catRowRef}
        className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide px-4 pt-2 pb-1.5"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        aria-label="Shop categories"
      >
        {tabs.map((cat) => {
          const isActive = effectiveCategory === cat.slug;
          return (
            <BarChip
              key={cat.slug || "all"}
              active={isActive}
              activeClassName={categoryActiveStyle(cat.slug)}
              data-active={isActive}
              onClick={() => {
                setPendingCategory(cat.slug);
                pushParams({ category: cat.slug || null, subcat: null, tag: null });
              }}
              aria-pressed={isActive}
              className={isPending && pendingCategory === cat.slug ? "opacity-80" : undefined}
            >
              <span className="flex items-center [&>svg]:w-3.5 [&>svg]:h-3.5">
                {categoryIcon(cat.slug)}
              </span>
              <span className="max-w-[120px] truncate">{cat.name}</span>
            </BarChip>
          );
        })}
      </div>

      {/* Row 2: Sort, unified Filters button, and 1-tap contextual sub-filters */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide px-4 pb-2"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        aria-label="Refine products"
      >
        <BarChip
          active={!!activeSort}
          onClick={() => setSheet("sort")}
          aria-label={`Sort: ${sortLabel}`}
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          <span className="max-w-[90px] truncate">{sortLabel}</span>
          <ChevronDown className="w-3 h-3" />
        </BarChip>

        <BarChip
          active={activeFilterCount > 0}
          onClick={() => setSheet("filters")}
          aria-label={`Filters${activeFilterCount > 0 ? `, ${activeFilterCount} active` : ""}`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="ml-0.5 min-w-4 h-4 px-1 bg-white text-brand text-[11px] font-bold rounded-full flex items-center justify-center">
              {activeFilterCount}
            </span>
          )}
        </BarChip>

        {activeSubs.length > 0 && (
          <>
            <span
              className="w-px h-4 shrink-0 mx-0.5 bg-gray-200 dark:bg-white/15"
              aria-hidden="true"
            />
            <BarChip
              active={!activeSubValue}
              onClick={() => pushParams({ subcat: null, tag: null })}
              aria-pressed={!activeSubValue}
            >
              All {activeTab?.name ?? "Items"}
            </BarChip>
            {activeSubs.map((sub) => {
              const isSubActive = activeSubValue === sub.value;
              return (
                <BarChip
                  key={`${sub.param}:${sub.value}`}
                  active={isSubActive}
                  onClick={() =>
                    pushParams({
                      subcat: sub.param === "subcat" && !isSubActive ? sub.value : null,
                      tag: sub.param === "tag" && !isSubActive ? sub.value : null,
                    })
                  }
                  aria-pressed={isSubActive}
                >
                  {sub.label}
                </BarChip>
              );
            })}
          </>
        )}
      </div>

      {/* ── Sort sheet ── */}
      <Sheet open={sheet === "sort"} onClose={() => setSheet(null)} title="Sort by">
        <div className="space-y-1">
          {[{ label: "Default", value: "" }, ...SORT_OPTIONS].map((o) => (
            <SheetOption
              key={o.value || "default"}
              active={activeSort === o.value}
              label={o.label}
              onClick={() => {
                pushParams({ sort: o.value || null });
                setSheet(null);
              }}
            />
          ))}
        </div>
      </Sheet>

      {/* ── Unified Filters sheet ── */}
      <Sheet open={sheet === "filters"} onClose={() => setSheet(null)} title="Filter gifts">
        {/* Highlights */}
        <p className="text-[12px] font-bold uppercase tracking-wider text-gray-400 mb-2">
          Highlights
        </p>
        <div className="flex flex-wrap gap-2 mb-5">
          <button
            type="button"
            onClick={() => toggleParam("onSale", "1")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all",
              activeOnSale === "1"
                ? "bg-brand border-brand text-white shadow-sm"
                : "bg-gray-50 dark:bg-white/5 border-transparent text-gray-700 dark:text-gray-300"
            )}
          >
            <Percent className="w-3.5 h-3.5" />
            On Sale
          </button>
          <button
            type="button"
            onClick={() => toggleParam("personalizable", "1")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all",
              activePersonalizable === "1"
                ? "bg-brand border-brand text-white shadow-sm"
                : "bg-gray-50 dark:bg-white/5 border-transparent text-gray-700 dark:text-gray-300"
            )}
          >
            <Tag className="w-3.5 h-3.5" />
            Personalizable
          </button>
        </div>

        {/* Budget */}
        <p className="text-[12px] font-bold uppercase tracking-wider text-gray-400 mb-2">
          Budget
        </p>
        <div className="grid grid-cols-2 gap-2">
          {BUDGET_PRESETS.map((preset) => {
            const isActive = isPresetActive(preset.min, preset.max);
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  pushParams({
                    minPrice: isActive || preset.min <= 0 ? null : String(preset.min),
                    maxPrice: isActive || preset.max === null ? null : String(preset.max),
                  })
                }
                className={cn(
                  "px-3 py-2.5 rounded-xl text-xs font-bold transition-all border",
                  isActive
                    ? "bg-brand border-brand text-white shadow-sm"
                    : "bg-gray-50 dark:bg-white/5 border-transparent text-gray-700 dark:text-gray-300 hover:border-brand/40"
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 mt-3 mb-5">
          <div className="flex-1 relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">
              KSh
            </span>
            <input
              type="number"
              placeholder="Min"
              value={customMin}
              onChange={(e) => setCustomMin(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm font-semibold bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-brand/40"
            />
          </div>
          <span className="text-xs font-bold text-gray-400">—</span>
          <div className="flex-1 relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">
              KSh
            </span>
            <input
              type="number"
              placeholder="Max"
              value={customMax}
              onChange={(e) => setCustomMax(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm font-semibold bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-brand/40"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              pushParams({
                minPrice: customMin ? String(customMin) : null,
                maxPrice: customMax ? String(customMax) : null,
              });
              setCustomMin("");
              setCustomMax("");
              setSheet(null);
            }}
            disabled={!customMin && !customMax}
            className="px-4 py-2.5 rounded-xl text-xs font-bold bg-brand text-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-brand-dark transition-all"
          >
            Apply
          </button>
        </div>

        {/* New Arrivals */}
        <p className="text-[12px] font-bold uppercase tracking-wider text-gray-400 mb-2">
          New arrivals
        </p>
        <div className="flex gap-2 mb-5">
          {[
            { label: "Any time", value: "" },
            { label: "Last 7 days", value: "7d" },
            { label: "Last 30 days", value: "30d" },
          ].map((o) => {
            const isActive = activeNew === o.value;
            return (
              <button
                key={o.value || "any"}
                type="button"
                onClick={() => pushParams({ newArrivals: o.value || null })}
                className={cn(
                  "px-3.5 py-2 rounded-xl text-xs font-bold border transition-all",
                  isActive
                    ? "bg-brand border-brand text-white shadow-sm"
                    : "bg-gray-50 dark:bg-white/5 border-transparent text-gray-700 dark:text-gray-300"
                )}
              >
                {o.label}
              </button>
            );
          })}
        </div>

        {/* Minimum rating */}
        <p className="text-[12px] font-bold uppercase tracking-wider text-gray-400 mb-2">
          Minimum rating
        </p>
        <div className="flex gap-2">
          {[4, 3, 2].map((r) => {
            const isActive = activeMinRating === String(r);
            return (
              <button
                key={r}
                type="button"
                onClick={() => toggleParam("minRating", String(r))}
                className={cn(
                  "flex items-center gap-1 px-4 py-2.5 rounded-xl text-sm font-bold transition-all border",
                  isActive
                    ? "bg-yellow-400 border-yellow-400 text-white shadow-sm"
                    : "bg-gray-50 dark:bg-white/5 border-transparent text-gray-700 dark:text-gray-300 hover:border-yellow-300"
                )}
              >
                {r}+ <Star className="w-3.5 h-3.5 fill-current" />
              </button>
            );
          })}
        </div>

        {(activeFilterCount > 0 || activeSort || activeSubValue) && (
          <button
            type="button"
            onClick={() => {
              pushParams({
                sort: null,
                onSale: null,
                newArrivals: null,
                personalizable: null,
                minPrice: null,
                maxPrice: null,
                minRating: null,
                subcat: null,
                tag: null,
              });
              setSheet(null);
            }}
            className="mt-5 w-full py-2.5 rounded-xl text-xs font-bold text-brand bg-brand/10 hover:bg-brand/20 transition-colors"
          >
            Reset all filters
          </button>
        )}
      </Sheet>
    </div>
  );
}
