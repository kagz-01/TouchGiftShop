"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  HeartHandshake,
  Loader2,
  MessageCircle,
  Search,
  Sparkles,
  X,
} from "lucide-react";

interface ProductOption {
  id: string;
  name: string;
  price: number;
  image_url: string | null;
  category?: string | null;
}

interface ConciergeResolutionModalProps {
  order: {
    id: string;
    sender_name: string;
    sender_phone: string;
    recipient_name: string;
    total_amount: number;
    product_name?: string | null;
  };
  onClose: () => void;
  onSaved?: (resolveUrl: string) => void;
}

function cleanWaPhone(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("0")) return `254${d.slice(1)}`;
  return d;
}

export function ConciergeResolutionModal({
  order,
  onClose,
  onSaved,
}: ConciergeResolutionModalProps) {
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reason, setReason] = useState(
    `We're preparing ${order.recipient_name}'s gift! Our team noticed ${
      order.product_name || "your selected item"
    } just ran out of fresh stock, and we want to make sure their surprise still arrives right on time.`
  );
  const [complimentaryTouch, setComplimentaryTouch] = useState(
    "Complimentary handwritten card & luxury ribbon upgrade on the house"
  );
  const [walletBonusPercent, setWalletBonusPercent] = useState(10);
  const [allowBrowseAll, setAllowBrowseAll] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [resolveUrl, setResolveUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [prodRes, resRes] = await Promise.all([
          fetch("/api/products?limit=80"),
          fetch(`/api/admin/orders/${order.id}/resolution`),
        ]);
        const prodJson = await prodRes.json().catch(() => ({}));
        const resJson = await resRes.json().catch(() => ({}));
        if (!active) return;

        const list = Array.isArray(prodJson.products)
          ? prodJson.products
          : Array.isArray(prodJson)
          ? prodJson
          : [];
        setProducts(list);

        if (resJson.resolution) {
          const r = resJson.resolution;
          if (Array.isArray(r.suggestedProductIds)) setSelectedIds(r.suggestedProductIds);
          if (r.reason) setReason(r.reason);
          if (r.complimentaryTouch !== undefined) setComplimentaryTouch(r.complimentaryTouch || "");
          if (typeof r.walletBonusPercent === "number") setWalletBonusPercent(r.walletBonusPercent);
          if (typeof r.allowBrowseAll === "boolean") setAllowBrowseAll(r.allowBrowseAll);
          if (r.token) {
            setResolveUrl(`${window.location.origin}/resolve/${order.id}?token=${r.token}`);
          }
        }
      } finally {
        if (active) setLoadingProducts(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [order.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q)
    );
  }, [products, search]);

  const toggleProduct = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const handleGenerate = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/resolution`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          suggestedProductIds: selectedIds,
          reason,
          complimentaryTouch: complimentaryTouch.trim() || null,
          walletBonusPercent,
          allowBrowseAll,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not create resolution link");
        return;
      }
      setResolveUrl(json.resolveUrl);
      onSaved?.(json.resolveUrl);
    } catch {
      setError("Network error saving resolution offer");
    } finally {
      setSaving(false);
    }
  };

  const waHref = resolveUrl
    ? `https://wa.me/${cleanWaPhone(order.sender_phone)}?text=${encodeURIComponent(
        `Hi ${(order.sender_name || "there").split(" ")[0]}, quick update from TouchGiftShop on ${order.recipient_name}'s gift (#${order.id.slice(0, 8)}).\n\n${reason}\n\nPick a replacement, top up, convert to a Gift Card/Wallet (+${walletBonusPercent}% bonus), or request a full refund here:\n${resolveUrl}`
      )}`
    : "";

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-stone-200 max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#9B1B5A] flex items-center gap-1.5">
              <HeartHandshake className="w-3.5 h-3.5" />
              Concierge Swap &amp; Care Link
            </p>
            <h3 className="font-display text-lg font-bold text-[#1A000A]">
              Item Unavailable? Save {order.recipient_name}&apos;s Gift
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:bg-stone-100 hover:text-gray-700"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">
            Warm message to {order.sender_name}
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-[#FAF7F5] p-3 text-xs text-[#1A000A] focus:outline-none focus:border-[#9B1B5A]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-600 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#8A6216]" />
              Free Care Touch (optional)
            </label>
            <input
              type="text"
              value={complimentaryTouch}
              onChange={(e) => setComplimentaryTouch(e.target.value)}
              placeholder="e.g. Free ribbon & card upgrade"
              className="w-full rounded-xl border border-stone-200 bg-[#FAF7F5] px-3 py-2 text-xs focus:outline-none focus:border-[#9B1B5A]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">
              Wallet / Gift Card Care Bonus (%)
            </label>
            <input
              type="number"
              min={0}
              max={25}
              value={walletBonusPercent}
              onChange={(e) => setWalletBonusPercent(Number(e.target.value) || 0)}
              className="w-full rounded-xl border border-stone-200 bg-[#FAF7F5] px-3 py-2 text-xs focus:outline-none focus:border-[#9B1B5A]"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">
              Curated Replacement Picks ({selectedIds.length}/4)
            </label>
            <label className="flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer">
              <input
                type="checkbox"
                checked={allowBrowseAll}
                onChange={(e) => setAllowBrowseAll(e.target.checked)}
                className="accent-[#9B1B5A]"
              />
              Also let customer browse all gifts
            </label>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search replacement gifts (paid credit: KSh..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-200 bg-[#FAF7F5] text-xs focus:outline-none focus:border-[#9B1B5A]"
            />
          </div>

          {loadingProducts ? (
            <div className="py-6 text-center text-xs text-gray-500">
              <Loader2 className="w-4 h-4 animate-spin inline mr-1.5" />
              Loading catalog...
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
              {filtered.slice(0, 30).map((p) => {
                const picked = selectedIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleProduct(p.id)}
                    className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all ${
                      picked
                        ? "border-[#9B1B5A] bg-[#9B1B5A]/5 ring-1 ring-[#9B1B5A]"
                        : "border-stone-200 hover:bg-stone-50"
                    }`}
                  >
                    <img
                      src={p.image_url || "/images/placeholder-gift.jpg"}
                      alt={p.name}
                      className="w-10 h-10 rounded-lg object-cover shrink-0 bg-stone-100"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#1A000A] truncate">{p.name}</p>
                      <p className="text-[11px] font-bold text-[#8A6216]">
                        KSh {Number(p.price).toLocaleString()}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
            {error}
          </p>
        )}

        {resolveUrl && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 space-y-2.5">
            <p className="text-xs font-bold text-emerald-900">
              Concierge Resolution Link Ready!
            </p>
            <p className="text-[11px] font-mono text-emerald-800 break-all bg-white/80 p-2 rounded-lg border border-emerald-200">
              {resolveUrl}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(resolveUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-emerald-300 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied!" : "Copy Link"}
              </button>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16A34A] text-white text-xs font-bold hover:opacity-95"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Send via WhatsApp
              </a>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-bold text-gray-700 hover:bg-stone-50"
          >
            Close
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleGenerate}
            className="px-4 py-2 rounded-xl bg-[#9B1B5A] text-white text-xs font-bold hover:opacity-95 disabled:opacity-50 inline-flex items-center gap-2"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {resolveUrl ? "Update Resolution Link" : "Generate Concierge Link"}
          </button>
        </div>
      </div>
    </div>
  );
}
