"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, ChevronDown, Leaf, Package, Sparkles, X, ZoomIn } from "lucide-react";
import {
  WRAP_CATEGORIES,
  WRAP_OPTIONS,
  getCategoryLabel,
  getWrapOption,
  type WrapCategoryId,
  type WrapOption,
} from "@/lib/gift-wrapping";

export type WrapType = string;
export { WRAP_OPTIONS, getWrapOption };

interface Props {
  value: string;
  onChange: (value: string) => void;
  options?: readonly WrapOption[];
  theme?: "b2c" | "corporate";
  /** Compact inline mode used inside per-item accordions */
  compact?: boolean;
}

type CategoryTab = WrapCategoryId | "all";

export default function GiftWrapSelector({
  value,
  onChange,
  options,
  theme = "b2c",
  compact = false,
}: Props) {
  const isCorp = theme === "corporate";
  const activePool = (options && options.length > 0 ? options : WRAP_OPTIONS).filter(
    (opt) => opt.id === "none" || opt.active !== false
  );
  const selected = getWrapOption(value, activePool);

  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<CategoryTab>(() =>
    selected.category !== "none" ? selected.category : "paper_fabric"
  );
  const [zoomedWrap, setZoomedWrap] = useState<WrapOption | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync active category tab when external wrap value changes (e.g. URL query param)
  useEffect(() => {
    if (selected.category !== "none") {
      setActiveCategory(selected.category);
    }
  }, [selected.category]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!isOpen && !zoomedWrap) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (zoomedWrap) setZoomedWrap(null);
        else setIsOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (zoomedWrap) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [isOpen, zoomedWrap]);

  const paidWraps = activePool.filter((opt) => opt.category !== "none");
  const visibleWraps =
    activeCategory === "all"
      ? paidWraps
      : paidWraps.filter((opt) => opt.category === activeCategory);

  const handleSelect = (nextId: string) => {
    onChange(nextId);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="space-y-3 relative">
      {/* Header + Quick Free Eco Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3
            className={`font-display font-bold ${
              isCorp
                ? "text-white text-xl"
                : compact
                ? "text-brand-deep text-sm"
                : "text-brand-deep text-lg"
            }`}
          >
            Presentation &amp; Wrapping
          </h3>
          <p className={`text-xs mt-0.5 ${isCorp ? "text-white/60" : "text-brand-muted"}`}>
            Filter by material style and preview every wrap before checkout
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleSelect("none")}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors min-h-[34px] ${
            selected.id === "none"
              ? isCorp
                ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                : "bg-emerald-50 border-emerald-300 text-emerald-800"
              : isCorp
              ? "bg-white/5 border-white/15 text-white/70 hover:text-white"
              : "bg-stone-50 border-black/10 text-gray-600 hover:bg-stone-100"
          }`}
        >
          <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
          <span>No Wrapping · Free</span>
          {selected.id === "none" && <Check className="w-3 h-3" aria-hidden="true" />}
        </button>
      </div>

      {/* Selected Hero Preview + Rich Image Dropdown Trigger */}
      <div
        className={`rounded-2xl border transition-all ${
          isOpen
            ? isCorp
              ? "border-emerald-400 bg-white/[0.04] ring-2 ring-emerald-500/25"
              : "border-brand bg-white ring-2 ring-brand/15 shadow-sm"
            : selected.id !== "none"
            ? isCorp
              ? "border-emerald-500/60 bg-emerald-500/10"
              : "border-brand/40 bg-brand/[0.03]"
            : isCorp
            ? "border-white/15 bg-white/[0.03]"
            : "border-black/12 bg-white hover:border-black/25"
        }`}
      >
        <div className="flex items-center gap-3 p-3 sm:p-3.5">
          {/* Selected Visual Thumbnail or Eco Icon */}
          {selected.image ? (
            <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden flex-shrink-0 bg-[#EFEFF1] border border-black/5">
              <Image
                src={selected.image}
                alt={selected.label}
                fill
                sizes="80px"
                className="object-contain p-1"
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomedWrap(selected);
                }}
                aria-label={`Zoom preview of ${selected.label}`}
                className="absolute bottom-1 right-1 w-6 h-6 rounded-md bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors"
              >
                <ZoomIn className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl flex-shrink-0 flex flex-col items-center justify-center border ${
                isCorp
                  ? "bg-white/5 border-white/10 text-white/60"
                  : "bg-stone-50 border-black/5 text-gray-500"
              }`}
            >
              <Package className="w-6 h-6 mb-0.5 opacity-75" aria-hidden="true" />
              <span className="text-[10px] font-bold uppercase tracking-wider">Free</span>
            </div>
          )}

          {/* Main Interactive Trigger Body */}
          <button
            type="button"
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            onClick={() => setIsOpen((prev) => !prev)}
            className="flex-1 min-w-0 text-left flex items-center justify-between gap-3 py-1 focus:outline-none"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    selected.id === "none"
                      ? isCorp
                        ? "bg-white/10 text-white/75"
                        : "bg-stone-100 text-gray-600"
                      : isCorp
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-brand/10 text-brand"
                  }`}
                >
                  {selected.id === "none" ? (
                    "Eco Standard"
                  ) : (
                    <>
                      <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                      {getCategoryLabel(selected.category)}
                    </>
                  )}
                </span>
                <span
                  className={`text-xs font-bold ${
                    selected.price === 0
                      ? "text-emerald-600"
                      : isCorp
                      ? "text-amber-300"
                      : "text-brand-deep"
                  }`}
                >
                  {selected.price === 0
                    ? "Free"
                    : `+KSh ${selected.price.toLocaleString("en-US")}`}
                </span>
              </div>

              <p
                className={`font-bold text-sm sm:text-base truncate ${
                  isCorp ? "text-white" : "text-brand-deep"
                }`}
              >
                {selected.label}
              </p>
              <p
                className={`text-xs line-clamp-1 mt-0.5 ${
                  isCorp ? "text-white/60" : "text-brand-muted"
                }`}
              >
                {selected.desc}
              </p>
            </div>

            <span
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold flex-shrink-0 border transition-colors ${
                isCorp
                  ? "bg-white/10 border-white/15 text-white"
                  : "bg-stone-50 border-black/10 text-brand-deep"
              }`}
            >
              <span className="hidden sm:inline">
                {selected.id === "none" ? "Choose Wrap" : "Change"}
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  isOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </span>
          </button>
        </div>

        {/* Expandable Categorized Image Dropdown Panel */}
        {isOpen && (
          <div
            className={`border-t p-3 sm:p-4 space-y-3 ${
              isCorp
                ? "border-white/10 bg-[#120d10]"
                : "border-black/8 bg-stone-50/70 rounded-b-2xl"
            }`}
          >
            {/* Material/Style Filter Tabs */}
            <div
              role="tablist"
              aria-label="Gift wrap material categories"
              className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
            >
              {WRAP_CATEGORIES.filter((cat) =>
                paidWraps.some((w) => w.category === cat.id)
              ).map((cat) => {
                const count = paidWraps.filter((w) => w.category === cat.id).length;
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors min-h-[34px] border ${
                      active
                        ? isCorp
                          ? "bg-emerald-500 text-[#050304] border-emerald-500"
                          : "bg-brand text-white border-brand shadow-xs"
                        : isCorp
                        ? "bg-white/5 text-white/75 border-white/10 hover:bg-white/10"
                        : "bg-white text-gray-700 border-black/10 hover:bg-stone-100"
                    }`}
                  >
                    {cat.shortLabel} ({count})
                  </button>
                );
              })}

              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === "all"}
                onClick={() => setActiveCategory("all")}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors min-h-[34px] border ${
                  activeCategory === "all"
                    ? isCorp
                      ? "bg-emerald-500 text-[#050304] border-emerald-500"
                      : "bg-brand text-white border-brand shadow-xs"
                    : isCorp
                    ? "bg-white/5 text-white/75 border-white/10 hover:bg-white/10"
                    : "bg-white text-gray-700 border-black/10 hover:bg-stone-100"
                }`}
              >
                All ({paidWraps.length})
              </button>
            </div>

            {/* Active Category Subtitle */}
            {activeCategory !== "all" && (
              <p className={`text-[11px] font-medium px-1 ${isCorp ? "text-white/55" : "text-gray-500"}`}>
                {WRAP_CATEGORIES.find((c) => c.id === activeCategory)?.vibe}
              </p>
            )}

            {/* Image Option List */}
            <div
              role="listbox"
              aria-label="Wrapping options"
              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-0.5"
            >
              {visibleWraps.map((opt) => {
                const isSelected = value === opt.id;
                return (
                  <div
                    key={opt.id}
                    role="option"
                    aria-selected={isSelected}
                    className={`group relative flex items-center gap-3 p-2.5 rounded-xl border transition-all ${
                      isSelected
                        ? isCorp
                          ? "border-emerald-400 bg-emerald-500/15 shadow-xs"
                          : "border-brand bg-brand/5 shadow-xs"
                        : isCorp
                        ? "border-white/10 bg-white/[0.03] hover:border-white/25"
                        : "border-black/8 bg-white hover:border-brand/40"
                    }`}
                  >
                    {/* Option Thumbnail + Zoom Trigger */}
                    {opt.image && (
                      <button
                        type="button"
                        onClick={() => setZoomedWrap(opt)}
                        aria-label={`Inspect ${opt.label}`}
                        className="relative w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 bg-[#EFEFF1] border border-black/5 group/img"
                      >
                        <Image
                          src={opt.image}
                          alt={opt.label}
                          fill
                          sizes="64px"
                          className="object-contain p-1 group-hover/img:scale-105 transition-transform"
                        />
                        <span className="absolute bottom-1 right-1 w-5 h-5 rounded bg-black/55 text-white flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover/img:opacity-100 transition-opacity">
                          <ZoomIn className="w-3 h-3" aria-hidden="true" />
                        </span>
                      </button>
                    )}

                    {/* Select Action Button */}
                    <button
                      type="button"
                      onClick={() => handleSelect(opt.id)}
                      className="flex-1 min-w-0 text-left flex items-center justify-between gap-2 py-0.5"
                    >
                      <div className="min-w-0">
                        <p
                          className={`text-xs sm:text-sm font-bold leading-snug ${
                            isCorp ? "text-white" : "text-brand-deep"
                          }`}
                        >
                          {opt.label}
                        </p>
                        <p
                          className={`text-[11px] leading-snug mt-0.5 line-clamp-2 ${
                            isCorp ? "text-white/60" : "text-brand-muted"
                          }`}
                        >
                          {opt.desc}
                        </p>
                        <p
                          className={`text-xs font-extrabold mt-1 ${
                            isCorp ? "text-amber-300" : "text-brand"
                          }`}
                        >
                          +KSh {opt.price.toLocaleString("en-US")}
                        </p>
                      </div>

                      <span
                        className={`w-6 h-6 rounded-full border flex items-center justify-center flex-shrink-0 transition-colors ${
                          isSelected
                            ? isCorp
                              ? "bg-emerald-500 border-emerald-500 text-[#050304]"
                              : "bg-brand border-brand text-white"
                            : isCorp
                            ? "border-white/25 text-transparent"
                            : "border-black/20 text-transparent"
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  </div>
                );
              })}

              {/* Also allow selecting Eco Standard directly from dropdown footer */}
              <div
                role="option"
                aria-selected={value === "none"}
                className={`sm:col-span-2 flex items-center justify-between gap-3 p-2.5 rounded-xl border transition-colors ${
                  value === "none"
                    ? isCorp
                      ? "border-emerald-400 bg-emerald-500/15"
                      : "border-emerald-400 bg-emerald-50/70"
                    : isCorp
                    ? "border-white/10 bg-white/[0.02] hover:border-white/25"
                    : "border-black/8 bg-white hover:border-black/20"
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelect("none")}
                  className="flex-1 flex items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        isCorp ? "bg-white/10 text-white/75" : "bg-stone-100 text-gray-600"
                      }`}
                    >
                      <Leaf className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className={`text-xs font-bold ${isCorp ? "text-white" : "text-brand-deep"}`}>
                        No Wrapping (Eco Standard)
                      </p>
                      <p className={`text-[11px] truncate ${isCorp ? "text-white/60" : "text-brand-muted"}`}>
                        Secure protective kraft parcel · Free
                      </p>
                    </div>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full border flex items-center justify-center flex-shrink-0 ${
                      value === "none"
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : isCorp
                        ? "border-white/25 text-transparent"
                        : "border-black/20 text-transparent"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Lightbox Image Inspection Modal */}
      {zoomedWrap && zoomedWrap.image && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={zoomedWrap.label}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomedWrap(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-black/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-72 sm:h-80 w-full bg-[#EFEFF1]">
              <Image
                src={zoomedWrap.image}
                alt={zoomedWrap.label}
                fill
                sizes="(max-width: 640px) 100vw, 448px"
                className="object-contain p-4"
              />
              <button
                type="button"
                onClick={() => setZoomedWrap(null)}
                aria-label="Close wrap preview"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 text-gray-800 shadow flex items-center justify-center hover:bg-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                  {getCategoryLabel(zoomedWrap.category)}
                </p>
                <h4 className="font-display font-bold text-lg text-brand-deep leading-snug">
                  {zoomedWrap.label}
                </h4>
                <p className="text-xs text-brand-muted mt-0.5">{zoomedWrap.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  handleSelect(zoomedWrap.id);
                  setZoomedWrap(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-brand text-white text-xs font-bold hover:bg-brand-dark flex-shrink-0 whitespace-nowrap"
              >
                Select · +KSh {zoomedWrap.price.toLocaleString("en-US")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
