"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  HeartHandshake,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  Wallet,
} from "lucide-react";

interface ProductItem {
  id: string;
  name: string;
  price: number;
  image_url: string | null;
  category?: string | null;
}

interface ResolutionData {
  resolution: {
    orderId: string;
    token: string;
    status: "open" | "awaiting_topup" | "resolved";
    reason: string;
    allowBrowseAll: boolean;
    complimentaryTouch: string | null;
    walletBonusPercent: number;
    outcome?: {
      type: string;
      newProductName?: string;
      giftCardCode?: string;
      summary: string;
    };
  };
  order: {
    id: string;
    status: string;
    senderFirstName: string;
    recipientName: string;
    itemCredit: number;
    shippingFee: number;
    paidTotal: number;
    quantity: number;
    deliveryWindow: string | null;
    currentProduct: { id: string; name: string; price: number; image_url: string | null } | null;
  };
  suggestedProducts: ProductItem[];
  catalogProducts: ProductItem[];
}

export default function ResolveOrderPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const orderId = params.id as string;
  const token = searchParams.get("token") || "";
  const isTopupReturn = searchParams.get("topup") === "1";
  const topupRef = searchParams.get("ref") || "";

  const [data, setData] = useState<ResolutionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [surplusMode, setSurplusMode] = useState<"wallet" | "giftcard" | "refund">("wallet");
  const [showCatalog, setShowCatalog] = useState(false);
  const [search, setSearch] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);

  const loadData = useCallback(async () => {
    if (!token) {
      setError("This link is missing its security token.");
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(
        `/api/orders/${orderId}/resolve?token=${encodeURIComponent(token)}`
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not load your gift resolution options.");
        return;
      }
      setData(json);
    } catch {
      setError("Network error loading your order details.");
    } finally {
      setLoading(false);
    }
  }, [orderId, token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Auto-confirm Paystack top-up when returning from payment
  useEffect(() => {
    if (!isTopupReturn || !topupRef || !data || data.resolution.status === "resolved") return;
    let active = true;
    (async () => {
      setSubmitting(true);
      try {
        const res = await fetch(`/api/orders/${orderId}/resolve`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, action: "confirm_topup", ref: topupRef }),
        });
        const json = await res.json();
        if (!active) return;
        if (res.ok && json.resolution) {
          setData((prev) => (prev ? { ...prev, resolution: json.resolution } : prev));
        } else {
          setError(json.error || "Could not verify top-up payment yet.");
        }
      } finally {
        if (active) setSubmitting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isTopupReturn, topupRef, data, orderId, token]);

  const filteredCatalog = useMemo(() => {
    if (!data?.catalogProducts) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.catalogProducts;
    return data.catalogProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q)
    );
  }, [data, search]);

  const submitAction = async (payload: Record<string, unknown>) => {
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/orders/${orderId}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...payload }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Something went wrong. Please try again.");
        return;
      }
      if (json.requiresPayment && json.redirectUrl) {
        window.location.href = json.redirectUrl;
        return;
      }
      if (json.resolution) {
        setData((prev) => (prev ? { ...prev, resolution: json.resolution } : prev));
      }
    } catch {
      setError("Network error submitting your choice.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F5] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#9B1B5A] mx-auto" />
          <p className="text-sm text-gray-600">Loading your gift concierge options...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-[#FAF7F5] flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-stone-200 max-w-md w-full p-8 text-center space-y-4 shadow-sm">
          <HeartHandshake className="w-10 h-10 text-[#9B1B5A] mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#1A000A]">
            Link Unavailable
          </h1>
          <p className="text-sm text-gray-600">{error || "We could not find this resolution link."}</p>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1A000A] text-white text-sm font-semibold"
          >
            Visit TouchGiftShop <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const { resolution, order, suggestedProducts } = data;
  const bonusPct = resolution.walletBonusPercent ?? 10;
  const diff = selectedProduct ? Math.round(selectedProduct.price - order.itemCredit) : 0;
  const surplus = diff < 0 ? Math.abs(diff) : 0;
  const surplusBonus = Math.round((surplus * bonusPct) / 100);
  const fullBonus = Math.round((order.paidTotal * bonusPct) / 100);

  if (resolution.status === "resolved") {
    const giftCode = resolution.outcome?.giftCardCode;
    return (
      <div className="min-h-screen bg-[#FAF7F5] py-10 px-4">
        <div className="max-w-lg mx-auto bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm space-y-6 text-center">
          <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8A6216]">
              All Set, {order.senderFirstName}
            </p>
            <h1 className="font-display text-2xl font-bold text-[#1A000A]">
              Your Gift Is Taken Care Of
            </h1>
            <p className="text-sm text-gray-600 leading-relaxed">
              {resolution.outcome?.summary || "Your choice has been confirmed."}
            </p>
          </div>

          {giftCode && (
            <div className="rounded-2xl bg-[#1A000A] text-white p-5 space-y-3">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#E8C97A] font-bold">
                Your Active TouchGift Card
              </p>
              <p className="font-mono text-2xl font-bold tracking-wider">{giftCode}</p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(giftCode);
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 2000);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? "Copied Code!" : "Copy Gift Card Code"}
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href={`/track/${order.id}`}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#9B1B5A] text-white text-sm font-semibold hover:opacity-95"
            >
              Track Order #{order.id.slice(0, 8)}
            </Link>
            <Link
              href="/shop"
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full border border-stone-200 text-sm font-semibold text-[#1A000A] hover:bg-stone-50"
            >
              Browse Shop
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F5] py-8 px-4 pb-24">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Empathetic Concierge Header */}
        <div className="bg-[#1A000A] text-white rounded-3xl p-6 sm:p-8 shadow-lg space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#E8C97A] text-xs font-semibold">
            <HeartHandshake className="w-3.5 h-3.5" />
            TouchGift Concierge Care · Order #{order.id.slice(0, 8)}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
            Let&apos;s keep {order.recipientName}&apos;s surprise right on track, {order.senderFirstName}
          </h1>
          <p className="text-sm text-white/80 leading-relaxed">{resolution.reason}</p>

          {resolution.complimentaryTouch && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-[#D4A853]/15 border border-[#D4A853]/35 px-4 py-3 text-xs text-[#F5DFA4]">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#D4A853]" />
              <span>
                <strong>On the house:</strong> {resolution.complimentaryTouch}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
              <p className="text-[11px] uppercase tracking-wider text-white/60">Your Item Credit</p>
              <p className="text-lg font-bold text-white">KSh {order.itemCredit.toLocaleString()}</p>
            </div>
            <div className="rounded-2xl bg-white/8 border border-white/10 px-4 py-3">
              <p className="text-[11px] uppercase tracking-wider text-white/60">Delivery Covered</p>
              <p className="text-lg font-bold text-emerald-300">
                {order.shippingFee > 0 ? `KSh ${order.shippingFee.toLocaleString()} Paid` : "Free / Covered"}
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 font-medium">
            {error}
          </div>
        )}

        {/* Curated Quick-Swaps */}
        {suggestedProducts.length > 0 && (
          <section className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1A000A]">
                1. Hand-picked replacements ready now
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Tap any gift below to preview the instant balance or top-up.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {suggestedProducts.map((item) => {
                const isSelected = selectedProduct?.id === item.id;
                const d = Math.round(item.price - order.itemCredit);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedProduct(item)}
                    className={`flex items-center gap-3.5 p-3 rounded-2xl border text-left transition-all ${
                      isSelected
                        ? "border-[#9B1B5A] bg-[#9B1B5A]/5 ring-2 ring-[#9B1B5A]/20"
                        : "border-stone-200 hover:border-stone-300 bg-white"
                    }`}
                  >
                    <img
                      src={item.image_url || "/images/placeholder-gift.jpg"}
                      alt={item.name}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 bg-stone-100"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm text-[#1A000A] line-clamp-2">
                        {item.name}
                      </p>
                      <p className="text-xs font-bold text-[#8A6216] mt-1">
                        KSh {Number(item.price).toLocaleString()}
                      </p>
                      <p className="text-[11px] mt-0.5 font-medium text-gray-500">
                        {d === 0
                          ? "Even swap · KSh 0 extra"
                          : d > 0
                          ? `+KSh ${d.toLocaleString()} top-up`
                          : `KSh ${Math.abs(d).toLocaleString()} leftover for you`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Browse All Catalog Option */}
        {resolution.allowBrowseAll && (
          <section className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#1A000A]">
                  {suggestedProducts.length > 0 ? "2. Or pick any gift from our shop" : "1. Pick a replacement gift"}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Choose any item — pay only if it costs more, or keep the difference if it costs less.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCatalog((v) => !v)}
                className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-xs font-bold text-[#1A000A] shrink-0"
              >
                {showCatalog ? "Hide Catalog" : "Browse Gifts"}
              </button>
            </div>

            {(showCatalog || suggestedProducts.length === 0) && (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search wine, chocolates, flowers, hampers..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-200 bg-[#FAF7F5] text-sm focus:outline-none focus:border-[#9B1B5A]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
                  {filteredCatalog.map((item) => {
                    const isSelected = selectedProduct?.id === item.id;
                    const d = Math.round(item.price - order.itemCredit);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedProduct(item)}
                        className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all ${
                          isSelected
                            ? "border-[#9B1B5A] bg-[#9B1B5A]/5 ring-2 ring-[#9B1B5A]/20"
                            : "border-stone-200 hover:border-stone-300"
                        }`}
                      >
                        <img
                          src={item.image_url || "/images/placeholder-gift.jpg"}
                          alt={item.name}
                          className="w-12 h-12 rounded-lg object-cover shrink-0 bg-stone-100"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#1A000A] truncate">{item.name}</p>
                          <p className="text-xs font-bold text-[#8A6216]">
                            KSh {Number(item.price).toLocaleString()}
                          </p>
                          <p className="text-[11px] text-gray-500">
                            {d === 0
                              ? "Even swap"
                              : d > 0
                              ? `+KSh ${d.toLocaleString()} top-up`
                              : `KSh ${Math.abs(d).toLocaleString()} credit left`}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Selected Swap Confirmation & Surplus Handling */}
        {selectedProduct && (
          <section className="bg-white rounded-3xl border-2 border-[#9B1B5A] p-5 sm:p-6 space-y-4 shadow-md">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#9B1B5A]">
                  Selected Replacement
                </p>
                <h3 className="font-display text-lg font-bold text-[#1A000A]">
                  {selectedProduct.name}
                </h3>
              </div>
              <span className="text-base font-bold text-[#1A000A]">
                KSh {Number(selectedProduct.price).toLocaleString()}
              </span>
            </div>

            {diff === 0 && (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                Exact match with your paid credit — <strong>KSh 0 extra</strong>. Your delivery stays on schedule!
              </p>
            )}

            {diff > 0 && (
              <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
                Your paid credit covers <strong>KSh {order.itemCredit.toLocaleString()}</strong>. You only
                pay the <strong>KSh {diff.toLocaleString()}</strong> difference via M-Pesa/Paystack.
              </p>
            )}

            {diff < 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#1A000A]">
                  This gift leaves <strong>KSh {surplus.toLocaleString()}</strong> extra. How would you
                  like to use it?
                </p>
                <label className="flex items-start gap-3 p-3 rounded-xl border border-stone-200 cursor-pointer hover:bg-stone-50">
                  <input
                    type="radio"
                    name="surplusMode"
                    checked={surplusMode === "wallet"}
                    onChange={() => setSurplusMode("wallet")}
                    className="mt-0.5 accent-[#9B1B5A]"
                  />
                  <span className="text-xs">
                    <span className="font-bold text-[#1A000A] block">
                      Keep in TouchGift Wallet (+{bonusPct}% Care Bonus = KSh{" "}
                      {(surplus + surplusBonus).toLocaleString()})
                    </span>
                    <span className="text-gray-500">Instant store credit for your next surprise.</span>
                  </span>
                </label>
                <label className="flex items-start gap-3 p-3 rounded-xl border border-stone-200 cursor-pointer hover:bg-stone-50">
                  <input
                    type="radio"
                    name="surplusMode"
                    checked={surplusMode === "giftcard"}
                    onChange={() => setSurplusMode("giftcard")}
                    className="mt-0.5 accent-[#9B1B5A]"
                  />
                  <span className="text-xs">
                    <span className="font-bold text-[#1A000A] block">
                      Turn into a Shareable Gift Card (+{bonusPct}% Bonus = KSh{" "}
                      {(surplus + surplusBonus).toLocaleString()})
                    </span>
                    <span className="text-gray-500">Get a digital gift code you can send or keep.</span>
                  </span>
                </label>
                <label className="flex items-start gap-3 p-3 rounded-xl border border-stone-200 cursor-pointer hover:bg-stone-50">
                  <input
                    type="radio"
                    name="surplusMode"
                    checked={surplusMode === "refund"}
                    onChange={() => setSurplusMode("refund")}
                    className="mt-0.5 accent-[#9B1B5A]"
                  />
                  <span className="text-xs">
                    <span className="font-bold text-[#1A000A] block">
                      Refund KSh {surplus.toLocaleString()} back to M-Pesa / Card
                    </span>
                    <span className="text-gray-500">Returned via Paystack (1–2 business days).</span>
                  </span>
                </label>
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                submitAction({
                  action: "swap",
                  newProductId: selectedProduct.id,
                  ...(diff < 0 ? { surplusMode } : {}),
                })
              }
              className="w-full py-3.5 rounded-full bg-[#9B1B5A] text-white font-bold text-sm hover:opacity-95 disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {diff > 0
                ? `Pay KSh ${diff.toLocaleString()} Difference & Confirm Swap`
                : "Confirm Gift Swap"}
            </button>
          </section>
        )}

        {/* Alternative: No Swap (Wallet / Gift Card / Full Refund) */}
        <section className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-base font-bold text-[#1A000A]">
            Prefer not to swap right now?
          </h2>
          <p className="text-xs text-gray-500">
            Your full payment (<strong>KSh {order.paidTotal.toLocaleString()}</strong> including delivery)
            is 100% protected:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={() => submitAction({ action: "full_wallet" })}
              className="p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-left space-y-1 transition-colors"
            >
              <Wallet className="w-4 h-4 text-emerald-700" />
              <p className="text-xs font-bold text-emerald-950">
                Wallet (+{bonusPct}% Bonus)
              </p>
              <p className="text-[11px] text-emerald-800">
                Get KSh {(order.paidTotal + fullBonus).toLocaleString()} instant credit
              </p>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => submitAction({ action: "full_giftcard" })}
              className="p-3.5 rounded-2xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-left space-y-1 transition-colors"
            >
              <Gift className="w-4 h-4 text-amber-700" />
              <p className="text-xs font-bold text-amber-950">
                Gift Card (+{bonusPct}% Bonus)
              </p>
              <p className="text-[11px] text-amber-800">
                KSh {(order.paidTotal + fullBonus).toLocaleString()} shareable code
              </p>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => submitAction({ action: "full_refund" })}
              className="p-3.5 rounded-2xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-left space-y-1 transition-colors"
            >
              <RotateCcw className="w-4 h-4 text-gray-700" />
              <p className="text-xs font-bold text-[#1A000A]">100% Full Refund</p>
              <p className="text-[11px] text-gray-600">
                KSh {order.paidTotal.toLocaleString()} back via Paystack
              </p>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
