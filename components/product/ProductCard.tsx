"use client";

import Link from "next/link";
import { formatKsh, cn } from "@/lib/utils";
import { parseProductUnitInfo } from "@/lib/product-units";
import { resolveColorCss } from "@/lib/color-map";
import type { Product } from "@/lib/types";
import { useState } from "react";
import { useSubscription } from "@/components/reminders/SubscriptionProvider";
import { Gift } from "lucide-react";
import ProductHoverImage from "@/components/product/ProductHoverImage";

interface ProductCardProps {
  product: Product;
  index?: number;
  className?: string;
}

export default function ProductCard({ product, index = 0, className }: ProductCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);
  const [showWishlistInput, setShowWishlistInput] = useState(false);
  const [wishlistSlug, setWishlistSlug] = useState("");
  const [addingToWishlist, setAddingToWishlist] = useState(false);
  const { isBuildingSubscription, subscriptionItems, addSubscriptionItem, removeSubscriptionItem } = useSubscription();
  const isPopular = index < 4;

  const isSelectedForSubscription = subscriptionItems.some(p => p.id === product.id);

  const handleAddToWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const savedSlug = localStorage.getItem("wishlist_slug");
    if (savedSlug) {
      setWishlistSlug(savedSlug);
      addToWishlist(savedSlug);
    } else {
      setShowWishlistInput(true);
    }
  };

  const addToWishlist = async (slug: string) => {
    setAddingToWishlist(true);
    try {
      const res = await fetch(`/api/wishlist/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      if (res.ok) {
        setWishlisted(true);
        localStorage.setItem("wishlist_slug", slug);
        setTimeout(() => setShowWishlistInput(false), 1500);
      }
    } catch {
      // ignore
    } finally {
      setAddingToWishlist(false);
    }
  };

  const handleCardClick = (e: React.MouseEvent) => {
    if (isBuildingSubscription) {
      e.preventDefault(); // stop navigation
      if (isSelectedForSubscription) {
        removeSubscriptionItem(product.id);
      } else {
        addSubscriptionItem(product as any);
      }
    }
  };

  return (
    <Link
      href={`/product/${product.id}`}
      onClick={handleCardClick}
      className={cn("group block no-underline", className)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className={cn("gift-card transition-all duration-300", isSelectedForSubscription && "ring-2 ring-brand ring-offset-2")}>
        {/* Image */}
        <div
          className={cn(
            "relative bg-white overflow-hidden rounded-t-[2.5rem]",
            product.image_url?.includes("/flowers/") ? "aspect-[4/5]" : "aspect-square"
          )}
        >
          {product.image_url ? (
            <ProductHoverImage
              primarySrc={product.image_url}
              images={product.images}
              alt={product.name}
              sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
              fit={product.image_url.includes("/flowers/") ? "cover" : "contain"}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-5xl bg-gradient-warm"><Gift className="w-12 h-12 text-brand/50" aria-hidden="true" /></div>
          )}

          {/* Gradient overlay */}
          <div
            className={cn(
              "absolute inset-0 bg-gradient-to-t from-brand-dark/60 via-transparent to-transparent transition-opacity duration-300",
              isHovered ? "opacity-100" : "opacity-0"
            )}
          />

          {/* Wishlist heart button */}
          <button
            onClick={handleAddToWishlist}
            className={cn(
              "absolute top-3 right-3 w-11 h-11 rounded-full flex items-center justify-center transition-all duration-300 z-10",
              wishlisted
                ? "bg-brand text-white shadow-ribbon"
                : "bg-white/10 backdrop-blur-md border border-white/20 text-white/80 hover:text-white hover:bg-white/20 hover:scale-110"
            )}
            aria-label="Add to wishlist"
          >
            {wishlisted ? (
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
            )}
          </button>

          {/* Wishlist slug input popup */}
          {showWishlistInput && (
            <div className="absolute top-14 right-3 bg-white/10 backdrop-blur-xl rounded-xl shadow-card-hover border border-white/20 p-3 z-20 w-56 animate-pop" onClick={(e) => e.stopPropagation()}>
              <p className="text-xs font-semibold mb-2 text-white">Your wishlist link?</p>
              <p className="text-[12px] text-white/70 mb-2">Paste your wishlist slug (from the URL)</p>
              <div className="flex gap-1">
                <input
                  type="text"
                  value={wishlistSlug}
                  onChange={(e) => setWishlistSlug(e.target.value)}
                  placeholder="e.g. grace"
                  className="flex-1 bg-black/20 border border-white/20 rounded-lg px-2 py-1.5 text-xs text-white placeholder-white/50 focus:outline-none focus:border-white/50"
                  onClick={(e) => e.stopPropagation()}
                />
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (wishlistSlug.trim()) addToWishlist(wishlistSlug.trim());
                  }}
                  disabled={!wishlistSlug.trim() || addingToWishlist}
                  className="px-2 py-1.5 bg-brand text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {addingToWishlist ? "..." : "Add"}
                </button>
              </div>
            </div>
          )}

          {/* Quick view / Subscription button */}
          <div
            className={cn(
              "absolute bottom-3 left-3 right-3 transition-all duration-300",
              (isHovered || isSelectedForSubscription) ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
            )}
          >
            {isBuildingSubscription ? (
              <button 
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (isSelectedForSubscription) removeSubscriptionItem(product.id);
                  else addSubscriptionItem(product as any);
                }}
                className={cn("w-full bg-white/10 backdrop-blur-md border border-white/20 rounded-xl px-4 py-3 text-center text-sm font-semibold shadow-soft transition-colors", 
                  isSelectedForSubscription ? "bg-white/30 text-white" : "text-white/90 hover:bg-white/20"
                )}
              >
                {isSelectedForSubscription ? "Added to Subscription" : "Add to Subscription"}
              </button>
            ) : (
              <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-xl px-4 py-3 text-center text-sm font-semibold text-white/90 shadow-soft">
                <span className="flex items-center justify-center gap-2">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                  Quick View
                </span>
              </div>
            )}
          </div>

          {/* Gift tag for popular items */}
          {isPopular && (
            <div className="gift-tag">
              <span className="flex items-center gap-1">
                <Gift className="w-4 h-4 inline-block" aria-hidden="true" />
                Popular
              </span>
            </div>
          )}

          {/* Stock badge */}
          {!product.in_stock && (
            <div className="absolute top-3 left-3 bg-brand-deep/80 backdrop-blur-sm text-white text-xs px-3 py-1.5 rounded-lg font-medium">
              Out of stock
            </div>
          )}

          {/* Personalizable badge */}
          {product.is_personalizable && (
            <div className="absolute top-3 left-3 bg-gold/90 backdrop-blur-sm text-brand-deep text-xs px-3 py-1.5 rounded-lg font-medium flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
              Customizable
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-4">
          <h3
            className="font-display font-semibold text-sm mb-1.5 line-clamp-2 transition-colors duration-300"
            style={{ color: "var(--text-primary)" }}
          >
            {product.name}
          </h3>
          <div className="flex items-center justify-between">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <p className="text-[#8A6216] dark:text-[#E8C97A] font-bold text-base">{formatKsh(product.price)}</p>
              {(() => {
                const u = parseProductUnitInfo(product);
                return u.priceSuffix ? (
                  <span className="text-xs font-semibold opacity-75" style={{ color: "var(--text-primary)" }}>
                    {u.priceSuffix}
                  </span>
                ) : null;
              })()}
            </div>
            <div
              className={cn(
                "w-11 h-11 rounded-full flex items-center justify-center transition-all duration-300",
                isHovered ? "scale-110" : ""
              )}
              style={{
                background: isHovered
                  ? "rgba(155,27,90,0.25)"
                  : "var(--surface)",
                color: "var(--text-primary)",
                border: "1px solid var(--card-border)",
              }}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
            </div>
          </div>
          {product.color_variants && product.color_variants.length > 0 && (
            <div className="flex items-center gap-1 mt-2 flex-wrap">
              {product.color_variants.slice(0, 6).map((cv, i) => (
                <span
                  key={i}
                  className="w-3.5 h-3.5 rounded-full border border-black/15"
                  style={{ background: resolveColorCss(cv.name, (cv as { hex?: string }).hex) }}
                  title={cv.name.trim()}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
