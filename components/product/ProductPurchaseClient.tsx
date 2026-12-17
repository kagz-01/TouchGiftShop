"use client";

import { useState } from "react";
import { Check, Zap, Camera, EyeOff } from "lucide-react";
import type { Product } from "@/lib/types";
import { formatKsh } from "@/lib/utils";
import { resolveColorCss } from "@/lib/color-map";
import ProductGallery from "@/components/product/ProductGallery";
import AddToCartButton from "@/components/product/AddToCartButton";

type MaterialType =
  | "leather"
  | "metal"
  | "wood"
  | "glass"
  | "fabric"
  | "apparel"
  | "drinkware"
  | "umbrella"
  | "largeformat"
  | "default";

interface ProductPurchaseClientProps {
  product: Product;
  primaryImage: string | null;
  galleryImages: string[];
  autoPersonalizable: boolean;
  materialType: MaterialType;
  descriptionSlot?: React.ReactNode;
  afterCtaSlot?: React.ReactNode;
}

export default function ProductPurchaseClient({
  product,
  primaryImage,
  galleryImages,
  autoPersonalizable,
  materialType,
  descriptionSlot,
  afterCtaSlot,
}: ProductPurchaseClientProps) {
  const [selectedColor, setSelectedColor] = useState<string | undefined>(
    product.color_variants?.[0]?.name
  );
  const [selectedSize, setSelectedSize] = useState<string | undefined>(
    product.size_variants?.[0]?.name
  );

  const activeColorVariant = product.color_variants?.find(
    (cv) => cv.name === selectedColor
  );
  const activeSizeVariant = product.size_variants?.find(
    (sv) => sv.name === selectedSize
  );

  const basePrice =
    product.sale_price && product.sale_price < product.price
      ? product.sale_price
      : product.price;
  const activePrice =
    activeSizeVariant?.priceOverride ??
    activeColorVariant?.priceOverride ??
    basePrice;

  const isOnSale =
    Boolean(product.sale_price && product.sale_price < product.price) &&
    activeSizeVariant?.priceOverride == null &&
    activeColorVariant?.priceOverride == null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 xl:gap-16 items-start">
      {/* ── Gallery ── */}
      <ProductGallery
        productName={product.name}
        image_url={primaryImage}
        images={galleryImages}
        in_stock={product.in_stock}
        is_personalizable={autoPersonalizable}
        materialType={materialType}
        externalImage={activeColorVariant?.image || null}
      />

      {/* ── Details panel ── */}
      <div className="space-y-5 lg:sticky lg:top-20">
        {/* Title & price */}
        <div>
          {product.category && (
            <p className="text-[12px] font-semibold text-brand/70 dark:text-white/60 uppercase tracking-wider mb-2">
              {product.category.replace(/-/g, " ")}
            </p>
          )}
          <h1 className="font-display text-2xl md:text-3xl font-bold text-brand-deep dark:text-white leading-tight mb-3">
            {product.name}
          </h1>
          <div className="flex items-baseline gap-3 flex-wrap">
            {isOnSale ? (
              <>
                <span className="text-3xl font-bold text-red-500">
                  {formatKsh(activePrice)}
                </span>
                <span className="text-xl text-gray-400 line-through">
                  {formatKsh(product.price)}
                </span>
                <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-bold">
                  Save {Math.round(((product.price - activePrice) / product.price) * 100)}%
                </span>
              </>
            ) : (
              <span className="text-3xl font-bold text-brand-deep dark:text-white">
                {formatKsh(activePrice)}
              </span>
            )}
            {!product.in_stock && (
              <span className="text-sm text-red-500 font-semibold">Out of stock</span>
            )}
          </div>
        </div>

        {/* Interactive Color Variants */}
        {product.color_variants && product.color_variants.length > 0 && (
          <div>
            <p className="text-[12px] font-semibold text-brand-muted uppercase tracking-wider mb-2">
              Color{selectedColor ? `: ${selectedColor.trim()}` : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              {product.color_variants.map((cv, i) => {
                const active = selectedColor === cv.name;
                return (
                  <button
                    key={`${cv.name}-${i}`}
                    type="button"
                    onClick={() => setSelectedColor(active ? undefined : cv.name)}
                    aria-pressed={active}
                    className={`flex items-center gap-2 px-3.5 py-2 border-2 rounded-xl text-sm font-medium transition-all ${
                      active
                        ? "border-[#9B1B5A] bg-[#9B1B5A]/8 text-[#9B1B5A] shadow-xs"
                        : "border-black/10 dark:border-white/15 hover:border-brand/50"
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                      style={{
                        background: resolveColorCss(
                          cv.name,
                          (cv as { hex?: string }).hex
                        ),
                      }}
                    />
                    <span>{cv.name.trim()}</span>
                    {cv.priceOverride != null && cv.priceOverride > 0 && (
                      <span className="text-xs text-brand font-bold">
                        {formatKsh(cv.priceOverride)}
                      </span>
                    )}
                    {active && <Check className="w-3.5 h-3.5 text-[#9B1B5A]" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Interactive Size Variants */}
        {product.size_variants && product.size_variants.length > 0 && (
          <div>
            <p className="text-[12px] font-semibold text-brand-muted uppercase tracking-wider mb-2">
              Size{selectedSize ? `: ${selectedSize}` : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              {product.size_variants.map((sv, i) => {
                const active = selectedSize === sv.name;
                return (
                  <button
                    key={`${sv.name}-${i}`}
                    type="button"
                    onClick={() => setSelectedSize(active ? undefined : sv.name)}
                    aria-pressed={active}
                    className={`flex items-center gap-2 px-4 py-2 border-2 rounded-xl text-sm font-medium transition-all ${
                      active
                        ? "border-[#9B1B5A] bg-[#9B1B5A]/8 text-[#9B1B5A] shadow-xs"
                        : "border-black/10 dark:border-white/15 hover:border-brand/50"
                    }`}
                  >
                    <span>{sv.name}</span>
                    {sv.priceOverride != null && sv.priceOverride > 0 && (
                      <span className="text-xs text-brand font-bold">
                        {formatKsh(sv.priceOverride)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Trust pills */}
        <div className="flex flex-wrap gap-2">
          {[
            { icon: <Zap className="w-3.5 h-3.5 text-gold-dark" />, label: "Same-day delivery" },
            { icon: <Camera className="w-3.5 h-3.5 text-brand" />, label: "Photo proof" },
            { icon: <EyeOff className="w-3.5 h-3.5 text-brand-muted" />, label: "Anonymous option" },
          ].map((pill, i) => (
            <div
              key={i}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-black/8 rounded-full text-[12px] font-semibold text-brand-muted shadow-sm"
            >
              {pill.icon}
              {pill.label}
            </div>
          ))}
        </div>

        {descriptionSlot}

        {/* Add to cart button */}
        <AddToCartButton
          product={product}
          initialColor={selectedColor}
          initialSize={selectedSize}
        />

        {afterCtaSlot}
      </div>
    </div>
  );
}
