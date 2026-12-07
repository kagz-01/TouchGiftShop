"use client";

import { useState, useEffect } from "react";
import { Search, X, Plus, Check, ShoppingBag, ExternalLink, Loader2 } from "lucide-react";
import { formatKsh } from "@/lib/utils";
import type { PoolSelectedItem } from "@/lib/pool-draft";

interface CatalogProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  sale_price?: number | null;
  image_url: string | null;
  description?: string | null;
}

const CATEGORIES = [
  { id: "", label: "All Gifts" },
  { id: "flowers", label: "Flowers" },
  { id: "hampers", label: "Hampers" },
  { id: "perfumes", label: "Perfumes" },
  { id: "chocolates", label: "Chocolates" },
  { id: "drinks", label: "Wines & Spirits" },
  { id: "her", label: "For Her" },
  { id: "him", label: "For Him" },
  { id: "corporate", label: "Corporate" },
];

interface PoolShopPickerModalProps {
  title: string;
  multiSelect?: boolean;
  selectedItems?: PoolSelectedItem[];
  onPickProduct: (item: PoolSelectedItem) => void;
  onOpenFullShop: () => void;
  onClose: () => void;
}

export function PoolShopPickerModal({
  title,
  multiSelect = false,
  selectedItems = [],
  onPickProduct,
  onOpenFullShop,
  onClose,
}: PoolShopPickerModalProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ limit: "18" });
        if (query.trim()) params.set("q", query.trim());
        if (category) params.set("category", category);
        const res = await fetch(`/api/products?${params}`);
        const data = await res.json();
        if (active) {
          setProducts(Array.isArray(data.products) ? data.products : []);
        }
      } catch {
        if (active) setProducts([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, category]);

  const handleSelect = (p: CatalogProduct) => {
    const unitPrice = p.sale_price && p.sale_price < p.price ? Number(p.sale_price) : Number(p.price);
    onPickProduct({
      id: p.id,
      name: p.name,
      price: unitPrice,
      quantity: 1,
      imageUrl: p.image_url || "",
    });
    if (multiSelect) {
      setRecentlyAddedId(p.id);
      setTimeout(() => setRecentlyAddedId((cur) => (cur === p.id ? null : cur)), 1000);
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl border border-black/10 shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-black/8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-lg text-brand-deep">{title}</h3>
            <p className="text-xs text-brand-muted">
              {multiSelect
                ? "Click gifts to add them to your pool bundle — contributors see every item"
                : "Select a real TouchGift product so contributors can see its photo and price"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenFullShop}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-brand/8 hover:bg-brand/15 text-brand text-xs font-bold transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Open Full Shop Page
              <ExternalLink className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close catalog picker"
              className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & Categories */}
        <div className="p-4 border-b border-black/6 space-y-3 bg-[#FFF8FA]">
          <div className="relative">
            <Search className="w-4 h-4 text-brand-muted/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search flowers, perfumes, hampers, wines, mugs…"
              className="w-full bg-white border border-black/10 rounded-xl pl-10 pr-4 py-2.5 text-sm text-brand-deep focus:outline-none focus:border-brand"
              autoFocus
            />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                  category === c.id
                    ? "bg-brand text-white border-brand"
                    : "bg-white text-brand-deep/70 border-black/10 hover:border-brand/40"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center text-brand-muted text-xs gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-brand" />
              Loading TouchGift catalog…
            </div>
          ) : products.length === 0 ? (
            <div className="py-16 text-center text-sm text-brand-muted">
              No products matched &ldquo;{query}&rdquo;. Try another keyword or clear category filter.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {products.map((p) => {
                const unitPrice = p.sale_price && p.sale_price < p.price ? Number(p.sale_price) : Number(p.price);
                const selectedQty = selectedItems.find(
                  (i) => i.id === p.id || i.name === p.name
                )?.quantity ?? 0;
                const justAdded = recentlyAddedId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl border p-2.5 flex flex-col justify-between bg-white transition-all ${
                      selectedQty > 0 ? "border-brand bg-brand/[0.02]" : "border-black/10 hover:border-brand/40"
                    }`}
                  >
                    <div>
                      <div className="aspect-square rounded-xl bg-stone-50 overflow-hidden mb-2.5 border border-black/5">
                        {p.image_url ? (
                          <img
                            src={p.image_url}
                            alt={p.name}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-brand-muted text-xs">
                            No photo
                          </div>
                        )}
                      </div>
                      <p className="text-xs font-bold text-brand-deep line-clamp-2 leading-snug mb-1">
                        {p.name}
                      </p>
                      <p className="text-xs font-extrabold text-brand mb-2.5">
                        {formatKsh(unitPrice)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelect(p)}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                        justAdded
                          ? "bg-emerald-600 text-white"
                          : "bg-brand text-white hover:bg-brand-dark"
                      }`}
                    >
                      {justAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Added!
                        </>
                      ) : multiSelect ? (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          {selectedQty > 0 ? `Add Another (${selectedQty})` : "Add to Pool"}
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" /> Choose Gift
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer for multi-select */}
        {multiSelect && (
          <div className="px-5 py-3.5 border-t border-black/8 bg-white flex items-center justify-between gap-3">
            <div className="text-xs text-brand-deep">
              <span className="font-bold">
                {selectedItems.reduce((s, i) => s + (i.quantity || 1), 0)} gift(s)
              </span>{" "}
              selected · Total{" "}
              <span className="font-bold text-brand">
                {formatKsh(
                  selectedItems.reduce((s, i) => s + i.price * (i.quantity || 1), 0)
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-brand text-white text-xs font-bold hover:bg-brand-dark transition-colors"
            >
              Done Picking
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
