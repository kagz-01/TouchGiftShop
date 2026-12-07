"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-browser";
import { stripLeadingEmoji } from "@/lib/display";
import ShareSendPanel from "@/components/ui/ShareSendPanel";
import { PoolShopPickerModal } from "@/components/pool/PoolShopPickerModal";
import {
  clearPoolDraft,
  createDefaultPoolDraft,
  deriveGiftSummary,
  loadPoolDraft,
  savePoolDraft,
  type PoolDraftState,
  type PoolSelectedItem,
  type PoolVoteOption,
} from "@/lib/pool-draft";
import {
  Gift,
  Users,
  Settings,
  Eye,
  Share2,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Upload,
  Calendar,
  Lock,
  Globe,
  Sparkles,
  Target,
  UserRound,
  Plus,
  Minus,
  Vote,
  X,
  Mic,
  ShoppingBag,
  ExternalLink,
  Trash2,
} from "lucide-react";

const STEPS = [
  { id: 1, title: "Recipient", icon: Gift, desc: "Who are you gifting?" },
  { id: 2, title: "Gift", icon: Sparkles, desc: "Pick gifts or vote options" },
  { id: 3, title: "Pool Setup", icon: Settings, desc: "Target & deadline" },
  { id: 4, title: "Privacy", icon: Lock, desc: "Control the experience" },
  { id: 5, title: "Preview", icon: Eye, desc: "See your pool page" },
  { id: 6, title: "Launch", icon: Share2, desc: "Share and collect" },
];

const OCCASIONS = [
  "🎂 Birthday",
  "💍 Wedding",
  "🎊 Anniversary",
  "👶 Baby Shower",
  "🎓 Graduation",
  "💼 Promotion",
  "🏠 Housewarming",
  "💝 Just Because",
  "🎄 Christmas",
  "🌸 Mother's Day",
  "👨 Father's Day",
  "💑 Valentine's",
  "✨ Other / Custom",
];

// ─── Step 1: Recipient ──────────────────────────────────────────────────────
function StepRecipient({
  data,
  set,
}: {
  data: PoolDraftState;
  set: (k: keyof PoolDraftState, v: unknown) => void;
}) {
  const [photoLoading, setPhotoLoading] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert("File too large. Max 5MB.");
      return;
    }
    setPhotoLoading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop();
      const path = `pool-photos/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage.from("avatars").upload(path, file);
      if (error) throw error;
      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
      set("recipientPhoto", urlData.publicUrl);
    } catch (err) {
      alert("Upload failed: " + (err as Error).message);
    } finally {
      setPhotoLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-semibold text-brand-deep mb-2">
          Recipient&apos;s Name *
        </label>
        <input
          value={data.recipientName}
          onChange={(e) => {
            set("recipientName", e.target.value);
            set("title", `Gift Pool for ${e.target.value}`);
          }}
          placeholder="e.g. Amira"
          className="w-full px-4 py-3 rounded-2xl border-2 border-brand/10 focus:border-brand focus:outline-none font-sans text-brand-deep bg-white transition-colors"
        />
      </div>

      <div>
        <label className="block text-sm font-semibold text-brand-deep mb-2">
          Occasion
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {OCCASIONS.map((occ) => (
            <button
              key={occ}
              type="button"
              onClick={() => {
                set("occasion", occ);
                if (occ !== "✨ Other / Custom") set("customOccasion", "");
              }}
              className={`py-2 px-3 rounded-xl text-sm font-medium transition-all duration-200 text-left ${
                data.occasion === occ
                  ? "bg-brand text-white shadow-md scale-[1.02]"
                  : "bg-brand/5 text-brand-deep hover:bg-brand/10"
              }`}
            >
              {stripLeadingEmoji(occ)}
            </button>
          ))}
        </div>
        {data.occasion === "✨ Other / Custom" && (
          <input
            value={data.customOccasion}
            onChange={(e) => set("customOccasion", e.target.value)}
            placeholder="Type your custom occasion, e.g. Retirement, Send-off..."
            className="w-full mt-3 px-4 py-3 rounded-2xl border-2 border-brand/10 focus:border-brand focus:outline-none font-sans text-brand-deep bg-white transition-colors"
            autoFocus
          />
        )}
      </div>

      <div>
        <label className="block text-sm font-semibold text-brand-deep mb-2">
          Recipient Photo{" "}
          <span className="text-brand-deep/40 font-normal">
            (optional — shown on pool page)
          </span>
        </label>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handlePhotoUpload}
          className="hidden"
          id="recipient-photo"
        />
        <label htmlFor="recipient-photo" className="block">
          {data.recipientPhoto ? (
            <div className="relative rounded-2xl overflow-hidden border-2 border-brand/20 group">
              <img
                src={data.recipientPhoto}
                alt="Recipient"
                className="w-full h-40 object-cover"
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <span className="text-white text-sm font-semibold">
                  {photoLoading ? "Uploading..." : "Change Photo"}
                </span>
              </div>
            </div>
          ) : (
            <div className="border-2 border-dashed border-brand/20 rounded-2xl p-6 text-center hover:border-brand/40 transition-colors cursor-pointer group">
              {photoLoading ? (
                <div className="w-8 h-8 border-4 border-brand border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              ) : (
                <Upload className="w-8 h-8 text-brand/30 group-hover:text-brand/60 mx-auto mb-2 transition-colors" />
              )}
              <p className="text-sm text-brand-deep/50">
                {photoLoading ? "Uploading..." : "Click to upload or drag & drop"}
              </p>
              <p className="text-xs text-brand-deep/30 mt-1">JPG, PNG up to 5MB</p>
            </div>
          )}
        </label>
      </div>

      <div className="flex items-center justify-between p-4 rounded-2xl bg-brand/5 border border-brand/10">
        <div>
          <p className="font-semibold text-brand-deep text-sm">Surprise Mode</p>
          <p className="text-xs text-brand-deep/60 mt-0.5">
            Recipient is notified only when the gift ships, not during collection
          </p>
        </div>
        <button
          type="button"
          onClick={() => set("surpriseMode", !data.surpriseMode)}
          className={`relative w-12 h-6 rounded-full transition-colors duration-300 ${
            data.surpriseMode ? "bg-brand" : "bg-gray-200"
          }`}
        >
          <span
            className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all duration-300 ${
              data.surpriseMode ? "left-7" : "left-1"
            }`}
          />
        </button>
      </div>
    </div>
  );
}

// ─── Per-option AI helper ────────────────────────────────────────────────────
function OptionAISuggester({
  onPick,
}: {
  onPick: (s: { name: string; price: number; image?: string }) => void;
}) {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{ name: string; price: number; image?: string }[]>([]);
  const [open, setOpen] = useState(false);

  const runAI = async () => {
    if (!q.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/ai/suggest?q=${encodeURIComponent(q)}&limit=4`);
      if (res.ok) {
        const d = await res.json();
        setResults(d.suggestions ?? []);
        setOpen(true);
      }
    } catch {
      /* noop */
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), runAI())}
          placeholder={`e.g. "tech lover, 25th birthday"`}
          className="flex-1 px-3 py-2 rounded-xl text-xs border border-rose-200 focus:border-rose-400 focus:outline-none bg-white"
        />
        <button
          type="button"
          onClick={runAI}
          disabled={loading}
          className="px-3 py-2 bg-rose-500 text-white rounded-xl text-xs font-semibold hover:bg-rose-600 transition-colors disabled:opacity-50"
        >
          {loading ? "…" : (
            <>
              <Sparkles className="w-3.5 h-3.5 inline" /> AI
            </>
          )}
        </button>
      </div>
      {open && results.length > 0 && (
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {results.map((r, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                onPick(r);
                setOpen(false);
                setQ("");
              }}
              className="p-2 rounded-xl text-left text-xs bg-rose-50 hover:bg-rose-100 border border-rose-100 transition-all"
            >
              <div className="font-semibold text-rose-900 truncate">{r.name}</div>
              <div className="text-rose-600">KES {r.price.toLocaleString()}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Step 2: Gift Curation (Bundle Shop Picker + Visual Poll) ─────────────────
function StepGift({
  data,
  setData,
  set,
  onOpenFullShop,
}: {
  data: PoolDraftState;
  setData: React.Dispatch<React.SetStateAction<PoolDraftState>>;
  set: (k: keyof PoolDraftState, v: unknown) => void;
  onOpenFullShop: (target: string) => void;
}) {
  const router = useRouter();
  const [pickerTarget, setPickerTarget] = useState<string | null>(null);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<
    { name: string; price: number; image: string }[]
  >([]);

  const syncItems = (nextItems: PoolSelectedItem[]) => {
    const summary = deriveGiftSummary(nextItems);
    setData((prev) => ({
      ...prev,
      selectedItems: nextItems,
      ...summary,
      targetAmount: summary.giftPrice,
    }));
  };

  const handleAddBundleItem = (item: PoolSelectedItem) => {
    const existingIdx = data.selectedItems.findIndex(
      (i) => (item.id && i.id === item.id) || i.name === item.name
    );
    const nextItems =
      existingIdx >= 0
        ? data.selectedItems.map((i, idx) =>
            idx === existingIdx ? { ...i, quantity: i.quantity + 1 } : i
          )
        : [...data.selectedItems, { ...item, quantity: item.quantity || 1 }];
    syncItems(nextItems);
  };

  const handleUpdateQty = (idx: number, delta: number) => {
    const nextItems = data.selectedItems
      .map((item, i) =>
        i === idx ? { ...item, quantity: item.quantity + delta } : item
      )
      .filter((item) => item.quantity > 0);
    syncItems(nextItems);
  };

  const handleAddCustomItem = () => {
    const priceNum = Number(customPrice);
    if (!customName.trim() || !(priceNum > 0)) return;
    handleAddBundleItem({
      name: customName.trim(),
      price: priceNum,
      quantity: 1,
      imageUrl: "",
    });
    setCustomName("");
    setCustomPrice("");
    setShowCustomForm(false);
  };

  const runAI = async () => {
    if (!data.aiQuery.trim()) return;
    setAiLoading(true);
    try {
      const res = await fetch(
        `/api/ai/suggest?q=${encodeURIComponent(data.aiQuery)}&limit=4`
      );
      if (res.ok) {
        const d = await res.json();
        setAiSuggestions(d.suggestions ?? []);
      }
    } catch {
      /* noop */
    } finally {
      setAiLoading(false);
    }
  };

  const updatePollOption = (
    index: number,
    patch: Partial<PoolVoteOption>
  ) => {
    const updated = data.pollOptions.map((opt, i) =>
      i === index ? { ...opt, ...patch } : opt
    );
    const maxPrice = Math.max(...updated.map((o) => Number(o.price) || 0));
    setData((prev) => ({
      ...prev,
      pollOptions: updated,
      ...(maxPrice > 0 ? { targetAmount: maxPrice } : {}),
    }));
  };

  const addPollOption = () => {
    if (data.pollOptions.length >= 4) return;
    set("pollOptions", [
      ...data.pollOptions,
      { name: "", price: 0, imageUrl: "", description: "" },
    ]);
  };

  const removePollOption = (index: number) => {
    if (data.pollOptions.length <= 2) return;
    set(
      "pollOptions",
      data.pollOptions.filter((_, i) => i !== index)
    );
  };

  return (
    <div className="space-y-5">
      {/* Mode toggle */}
      <div className="flex rounded-2xl overflow-hidden border-2 border-brand/10">
        <button
          type="button"
          onClick={() => set("isPollMode", false)}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-2 text-xs sm:text-sm font-semibold transition-all ${
            !data.isPollMode
              ? "bg-brand text-white"
              : "bg-white text-brand-deep/60 hover:bg-brand/5"
          }`}
        >
          <Gift className="w-4 h-4 shrink-0" />
          <span>Choose Gift(s) ({data.selectedItems.length || 1}+)</span>
        </button>
        <button
          type="button"
          onClick={() => set("isPollMode", true)}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-2 text-xs sm:text-sm font-semibold transition-all ${
            data.isPollMode
              ? "bg-brand text-white"
              : "bg-white text-brand-deep/60 hover:bg-brand/5"
          }`}
        >
          <Vote className="w-4 h-4 shrink-0" />
          <span>Let Contributors Vote</span>
        </button>
      </div>

      {!data.isPollMode ? (
        /* ── CURATE SINGLE GIFT OR MULTI-ITEM BUNDLE ── */
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#FFF5F8] border border-brand/15 p-4 space-y-3">
            <div>
              <p className="text-sm font-bold text-brand-deep">
                Select gifts from TouchGift Shop
              </p>
              <p className="text-xs text-brand-deep/65 mt-0.5">
                Pick 1 gift or combine multiple items into one group pool — contributors will see photos of everything you choose.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPickerTarget("gift")}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-brand text-white text-xs sm:text-sm font-bold hover:bg-brand-dark transition-colors shadow-sm"
              >
                <ShoppingBag className="w-4 h-4" />
                Pick from Catalog
              </button>
              <button
                type="button"
                onClick={() => onOpenFullShop("gift")}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white border border-brand/20 text-brand-deep text-xs sm:text-sm font-bold hover:border-brand transition-colors"
              >
                Browse Full Shop
                <ExternalLink className="w-3.5 h-3.5 text-brand" />
              </button>
            </div>
          </div>

          {/* Selected items bundle list */}
          {data.selectedItems.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-brand-deep/60">
                  Selected Gift Bundle ({data.selectedItems.reduce((s, i) => s + i.quantity, 0)} item
                  {data.selectedItems.reduce((s, i) => s + i.quantity, 0) > 1 ? "s" : ""})
                </p>
                <button
                  type="button"
                  onClick={() => setPickerTarget("gift")}
                  className="text-xs font-bold text-brand hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Another Item
                </button>
              </div>

              {data.selectedItems.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="flex items-center gap-3 p-3 rounded-2xl border border-black/10 bg-white"
                >
                  <div className="w-14 h-14 rounded-xl bg-stone-50 border border-black/5 overflow-hidden shrink-0 flex items-center justify-center">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Gift className="w-5 h-5 text-brand/40" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-brand-deep truncate">
                      {item.name}
                    </p>
                    <p className="text-xs font-semibold text-brand">
                      KES {(item.price * item.quantity).toLocaleString()}
                      {item.quantity > 1 && (
                        <span className="text-brand-deep/40 font-normal">
                          {" "}
                          (KES {item.price.toLocaleString()} each)
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleUpdateQty(idx, -1)}
                      aria-label="Decrease quantity"
                      className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-brand-deep"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleUpdateQty(idx, 1)}
                      aria-label="Increase quantity"
                      className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-brand-deep"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        syncItems(data.selectedItems.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove ${item.name}`}
                      className="w-7 h-7 rounded-lg text-red-500 hover:bg-red-50 flex items-center justify-center ml-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="text-xs font-semibold">Combined Pool Target</span>
                </div>
                <span className="text-sm font-extrabold text-emerald-800">
                  KES {data.giftPrice.toLocaleString()}
                </span>
              </div>
            </div>
          )}

          {/* Custom / Cash / AI fallback */}
          <div className="pt-1 space-y-3">
            <button
              type="button"
              onClick={() => setShowCustomForm((v) => !v)}
              className="w-full py-2.5 px-4 rounded-xl border border-dashed border-brand/25 text-xs font-semibold text-brand-deep/75 hover:border-brand hover:text-brand transition-colors flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              {showCustomForm
                ? "Hide Custom Item / AI Suggester"
                : "Or add a custom item / ask AI Suggester"}
            </button>

            {showCustomForm && (
              <div className="p-4 rounded-2xl border border-black/10 bg-stone-50/70 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_130px_auto] gap-2 items-end">
                  <div>
                    <label className="block text-[11px] font-bold text-brand-deep/70 mb-1">
                      Custom Item Name
                    </label>
                    <input
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="e.g. Custom Spa Voucher"
                      className="w-full px-3 py-2 rounded-xl border border-black/10 text-sm bg-white focus:outline-none focus:border-brand"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-brand-deep/70 mb-1">
                      Price (KES)
                    </label>
                    <input
                      type="number"
                      value={customPrice}
                      onChange={(e) => setCustomPrice(e.target.value)}
                      placeholder="5000"
                      className="w-full px-3 py-2 rounded-xl border border-black/10 text-sm bg-white focus:outline-none focus:border-brand"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCustomItem}
                    className="px-4 py-2 rounded-xl bg-brand-deep text-white text-xs font-bold hover:bg-brand transition-colors h-[38px]"
                  >
                    Add Item
                  </button>
                </div>

                <div className="pt-3 border-t border-black/8">
                  <p className="text-xs font-semibold text-brand-deep mb-2 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" /> AI Gift Suggester
                  </p>
                  <div className="flex gap-2">
                    <input
                      value={data.aiQuery}
                      onChange={(e) => set("aiQuery", e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), runAI())}
                      placeholder={`Describe ${data.recipientName || "recipient"}… e.g. "loves coffee & books"`}
                      className="flex-1 px-3 py-2 rounded-xl text-xs border border-amber-200 focus:border-amber-400 focus:outline-none bg-white"
                    />
                    <button
                      type="button"
                      onClick={runAI}
                      disabled={aiLoading}
                      className="px-3.5 py-2 bg-amber-500 text-white rounded-xl text-xs font-semibold hover:bg-amber-600 transition-colors disabled:opacity-50"
                    >
                      {aiLoading ? "…" : "Find"}
                    </button>
                  </div>
                  {aiSuggestions.length > 0 && (
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      {aiSuggestions.map((s, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() =>
                            handleAddBundleItem({
                              name: s.name,
                              price: s.price,
                              quantity: 1,
                              imageUrl: s.image || "",
                            })
                          }
                          className="p-2 rounded-xl text-left text-xs bg-white border border-black/10 hover:border-brand transition-all flex items-center gap-2"
                        >
                          {s.image && (
                            <img
                              src={s.image}
                              alt=""
                              className="w-8 h-8 rounded-lg object-cover shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-brand-deep truncate">{s.name}</p>
                            <p className="text-amber-700 font-bold">KES {s.price.toLocaleString()}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ── VISUAL VOTE / POLL MODE ── */
        <div className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-100 text-center">
            <p className="text-xs font-semibold text-rose-800">
              Pick 2–4 products from TouchGift Shop — contributors see each item&apos;s photo &amp; price and vote with their contribution!
            </p>
          </div>

          {data.pollOptions.map((opt, index) => (
            <div
              key={index}
              className="relative p-4 rounded-2xl border-2 border-rose-100 bg-white space-y-3 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center">
                    {index + 1}
                  </div>
                  <span className="text-sm font-bold text-brand-deep">
                    Option {index + 1}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPickerTarget(`poll-${index}`)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand text-white text-xs font-bold hover:bg-brand-dark transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" /> Pick from Shop
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenFullShop(`poll-${index}`)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-100 text-brand-deep text-xs font-semibold hover:bg-stone-200 transition-colors"
                    title="Browse full storefront to pick this option"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                  {data.pollOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removePollOption(index)}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 hover:text-red-600 transition-colors"
                      aria-label={`Remove option ${index + 1}`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Photo preview if chosen from catalog */}
              <div className="flex items-start gap-3">
                {opt.imageUrl && (
                  <div className="w-16 h-16 rounded-xl bg-stone-50 border border-black/10 overflow-hidden shrink-0">
                    <img
                      src={opt.imageUrl}
                      alt={opt.name || `Option ${index + 1}`}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
                <div className="flex-1 space-y-2">
                  <input
                    value={opt.name}
                    onChange={(e) => updatePollOption(index, { name: e.target.value })}
                    placeholder={`Option ${index + 1} gift name`}
                    className="w-full px-3 py-2 rounded-xl border border-rose-100 focus:border-brand focus:outline-none text-sm text-brand-deep bg-white"
                  />
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-brand-deep/60 w-10 shrink-0">
                      KES
                    </span>
                    <input
                      type="number"
                      value={opt.price || ""}
                      onChange={(e) =>
                        updatePollOption(index, { price: Number(e.target.value) })
                      }
                      placeholder="Price"
                      className="flex-1 px-3 py-2 rounded-xl border border-rose-100 focus:border-brand focus:outline-none text-sm text-brand-deep bg-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-rose-700 mb-1 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Or ask AI Suggest
                </p>
                <OptionAISuggester
                  onPick={(s) =>
                    updatePollOption(index, {
                      name: s.name,
                      price: s.price,
                      imageUrl: s.image || opt.imageUrl,
                    })
                  }
                />
              </div>
            </div>
          ))}

          {data.pollOptions.length < 4 && (
            <button
              type="button"
              onClick={addPollOption}
              className="w-full py-3 border-2 border-dashed border-rose-200 rounded-2xl text-sm font-semibold text-rose-600 hover:bg-rose-50 hover:border-rose-300 transition-all flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" /> Add Option ({data.pollOptions.length}/4)
            </button>
          )}

          {data.pollOptions.filter((o) => o.name && o.price > 0).length >= 2 && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <p className="text-xs font-semibold text-emerald-700">
                {data.pollOptions.filter((o) => o.name && o.price > 0).length} options ready · Target set to highest option (KES{" "}
                {Math.max(
                  ...data.pollOptions.map((o) => Number(o.price) || 0)
                ).toLocaleString()}
                )
              </p>
            </div>
          )}
        </div>
      )}

      {/* Catalog Modal Picker */}
      {pickerTarget && (
        <PoolShopPickerModal
          title={
            pickerTarget === "gift"
              ? "Add Gifts to Pool"
              : `Pick Product for Option ${Number(pickerTarget.replace("poll-", "")) + 1}`
          }
          multiSelect={pickerTarget === "gift"}
          selectedItems={pickerTarget === "gift" ? data.selectedItems : []}
          onPickProduct={(item) => {
            if (pickerTarget === "gift") {
              handleAddBundleItem(item);
            } else if (pickerTarget.startsWith("poll-")) {
              const idx = Number(pickerTarget.replace("poll-", ""));
              updatePollOption(idx, {
                name: item.name,
                price: item.price,
                imageUrl: item.imageUrl,
              });
            }
          }}
          onOpenFullShop={() => {
            const target = pickerTarget;
            setPickerTarget(null);
            onOpenFullShop(target);
          }}
          onClose={() => setPickerTarget(null)}
        />
      )}
    </div>
  );
}

// ─── Step 3: Pool Setup ──────────────────────────────────────────────────────
function StepPoolSetup({
  data,
  set,
}: {
  data: PoolDraftState;
  set: (k: keyof PoolDraftState, v: unknown) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <label className="block text-sm font-semibold text-brand-deep mb-2">
          Pool Title
        </label>
        <input
          value={data.title}
          onChange={(e) => set("title", e.target.value)}
          placeholder={`Gift Pool for ${data.recipientName || "Recipient"}`}
          className="w-full px-4 py-3 rounded-2xl border-2 border-brand/10 focus:border-brand focus:outline-none font-sans text-brand-deep bg-white"
        />
      </div>
      <div>
        <label className="block text-sm font-semibold text-brand-deep mb-2">
          Message to Contributors{" "}
          <span className="text-brand-deep/40 font-normal">(optional)</span>
        </label>
        <textarea
          value={data.description}
          onChange={(e) => set("description", e.target.value)}
          rows={3}
          placeholder={`Help us celebrate ${data.recipientName || "someone special"}!`}
          className="w-full px-4 py-3 rounded-2xl border-2 border-brand/10 focus:border-brand focus:outline-none font-sans text-brand-deep bg-white resize-none"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-brand-deep mb-2">
            Target (KES)
          </label>
          <input
            type="number"
            value={data.targetAmount || ""}
            onChange={(e) => set("targetAmount", Number(e.target.value))}
            className="w-full px-4 py-3 rounded-2xl border-2 border-brand/10 focus:border-brand focus:outline-none font-sans text-brand-deep bg-white"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-brand-deep mb-2">
            Min Contribution
          </label>
          <input
            type="number"
            value={data.minContribution || ""}
            onChange={(e) => set("minContribution", Number(e.target.value))}
            className="w-full px-4 py-3 rounded-2xl border-2 border-brand/10 focus:border-brand focus:outline-none font-sans text-brand-deep bg-white"
          />
        </div>
      </div>
      <div>
        <label className="block text-sm font-semibold text-brand-deep mb-2">
          <Calendar className="w-4 h-4 inline mr-1" />
          Deadline
        </label>
        <input
          type="date"
          value={data.deadline}
          min={new Date().toISOString().split("T")[0]}
          onChange={(e) => set("deadline", e.target.value)}
          className="w-full px-4 py-3 rounded-2xl border-2 border-brand/10 focus:border-brand focus:outline-none font-sans text-brand-deep bg-white"
        />
      </div>
      <div>
        <label className="block text-sm font-semibold text-brand-deep mb-3">
          If we overshoot the target…
        </label>
        <div className="grid grid-cols-2 gap-3">
          {[
            {
              val: "wallet_credit",
              label: "Platform Credit",
              desc: "Excess goes to your TouchGift wallet",
            },
            {
              val: "gift_upgrade",
              label: "Upgrade Gift",
              desc: "We suggest a better gift from the catalogue",
            },
          ].map((opt) => (
            <button
              key={opt.val}
              type="button"
              onClick={() => set("overTargetBehaviour", opt.val)}
              className={`p-3 rounded-2xl text-left border-2 transition-all ${
                data.overTargetBehaviour === opt.val
                  ? "border-brand bg-brand/5"
                  : "border-brand/10 hover:border-brand/30"
              }`}
            >
              <div className="font-semibold text-sm text-brand-deep">{opt.label}</div>
              <div className="text-xs text-brand-deep/50 mt-1">{opt.desc}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Step 4: Privacy ─────────────────────────────────────────────────────────
function StepPrivacy({
  data,
  set,
}: {
  data: PoolDraftState;
  set: (k: keyof PoolDraftState, v: unknown) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <label className="block text-sm font-semibold text-brand-deep mb-3">
          Contributor Visibility
        </label>
        <div className="grid grid-cols-2 gap-3">
          {[
            {
              val: "named",
              icon: Globe,
              label: "Named",
              desc: "Wanjiru contributed KES 500 — warm and social",
            },
            {
              val: "anonymous",
              icon: Lock,
              label: "Anonymous",
              desc: "Only the total shown — total privacy",
            },
          ].map((opt) => (
            <button
              key={opt.val}
              type="button"
              onClick={() => set("privacyMode", opt.val)}
              className={`p-4 rounded-2xl text-left border-2 transition-all ${
                data.privacyMode === opt.val
                  ? "border-brand bg-brand/5"
                  : "border-brand/10 hover:border-brand/30"
              }`}
            >
              <opt.icon
                className={`w-5 h-5 mb-2 ${
                  data.privacyMode === opt.val ? "text-brand" : "text-brand/40"
                }`}
              />
              <div className="font-semibold text-sm text-brand-deep">{opt.label}</div>
              <div className="text-xs text-brand-deep/50 mt-1">{opt.desc}</div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-semibold text-brand-deep mb-3">
          Voice/Video Message to Recipient (Optional)
        </label>
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-100 flex flex-col items-center justify-center gap-3 text-center">
          <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm">
            <Mic className="w-5 h-5 text-rose-500" />
          </div>
          <div>
            <p className="text-sm font-bold text-rose-900">Record a Message</p>
            <p className="text-xs text-rose-700 mt-1">
              Available from the Organizer Dashboard after launching your pool.
            </p>
          </div>
        </div>
      </div>

      {[
        {
          key: "ghostModeAllowed",
          label: "Allow Ghost Contributions",
          desc: "Contributors can pay without any name shown anywhere",
        },
        {
          key: "surpriseMode",
          label: "Surprise Mode",
          desc: "Recipient notified only when gift is dispatched",
        },
      ].map((toggle) => (
        <div
          key={toggle.key}
          className="flex items-center justify-between p-4 rounded-2xl bg-brand/5 border border-brand/10"
        >
          <div>
            <p className="font-semibold text-brand-deep text-sm">{toggle.label}</p>
            <p className="text-xs text-brand-deep/60 mt-0.5">{toggle.desc}</p>
          </div>
          <button
            type="button"
            onClick={() =>
              set(
                toggle.key as keyof PoolDraftState,
                !data[toggle.key as keyof PoolDraftState]
              )
            }
            className={`relative w-12 h-6 rounded-full transition-colors duration-300 ${
              data[toggle.key as keyof PoolDraftState] ? "bg-brand" : "bg-gray-200"
            }`}
          >
            <span
              className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all duration-300 ${
                data[toggle.key as keyof PoolDraftState] ? "left-7" : "left-1"
              }`}
            />
          </button>
        </div>
      ))}
    </div>
  );
}

// ─── Step 5: Preview ─────────────────────────────────────────────────────────
function StepPreview({ data }: { data: PoolDraftState }) {
  const validPollOptions = data.pollOptions.filter(
    (o) => o.name.trim() && o.price > 0
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-brand-deep/60 text-center">
        This is what contributors will see when they open your pool link.
      </p>
      <div className="rounded-3xl overflow-hidden border-2 border-brand/10 shadow-lg">
        <div className="bg-gradient-to-br from-brand-deep to-brand p-6 text-white text-center">
          <div className="w-16 h-16 rounded-full bg-white/20 mx-auto mb-3 flex items-center justify-center text-3xl overflow-hidden">
            {data.recipientPhoto ? (
              <img
                src={data.recipientPhoto}
                className="w-full h-full object-cover"
                alt=""
              />
            ) : (
              <Gift className="w-8 h-8" aria-hidden="true" />
            )}
          </div>
          <h3 className="font-display text-2xl font-bold">
            {data.title || `Gift Pool for ${data.recipientName}`}
          </h3>
          <p className="text-white/70 text-sm mt-1">
            {data.occasion === "✨ Other / Custom"
              ? data.customOccasion
              : stripLeadingEmoji(data.occasion)}
          </p>
        </div>
        <div className="bg-white p-5 space-y-4">
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="font-semibold text-brand-deep">KES 0</span>
              <span className="text-brand-deep/50">
                of KES {data.targetAmount.toLocaleString()}
              </span>
            </div>
            <div className="h-3 rounded-full bg-brand/10 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-brand to-gold w-0" />
            </div>
            <p className="text-xs text-brand-deep/40 mt-1">
              0% funded · {data.deadline} deadline
            </p>
          </div>

          {data.description && (
            <p className="text-sm text-brand-deep/70 italic">
              &ldquo;{data.description}&rdquo;
            </p>
          )}

          {/* Gift preview for contributors */}
          {data.isPollMode && validPollOptions.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-deep/50">
                Visual Poll Ballot ({validPollOptions.length} options)
              </p>
              {validPollOptions.map((opt, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 p-2.5 rounded-xl border border-black/10 bg-stone-50"
                >
                  {opt.imageUrl ? (
                    <img
                      src={opt.imageUrl}
                      alt={opt.name}
                      className="w-10 h-10 rounded-lg object-contain bg-white border border-black/5 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-brand/10 flex items-center justify-center text-xs font-bold text-brand shrink-0">
                      {idx + 1}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-brand-deep truncate">{opt.name}</p>
                    <p className="text-[11px] text-brand">KES {opt.price.toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : data.selectedItems.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-deep/50">
                Curated Gift{data.selectedItems.length > 1 ? " Bundle" : ""}
              </p>
              {data.selectedItems.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 p-2.5 rounded-xl border border-black/10 bg-stone-50"
                >
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-10 h-10 rounded-lg object-contain bg-white border border-black/5 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-brand/10 flex items-center justify-center shrink-0">
                      <Gift className="w-4 h-4 text-brand" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-brand-deep truncate">
                      {item.quantity > 1 ? `${item.quantity}× ` : ""}
                      {item.name}
                    </p>
                    <p className="text-[11px] text-brand">
                      KES {(item.price * item.quantity).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          <div className="space-y-2 text-xs text-brand-deep/50">
            <div className="flex items-center gap-2">
              <Users className="w-3.5 h-3.5" />
              <span>
                {data.privacyMode === "named"
                  ? "Contributors names visible"
                  : "Anonymous contributions"}
              </span>
            </div>
            {data.surpriseMode && (
              <div className="flex items-center gap-2">
                <Gift className="w-3.5 h-3.5" />
                <span>Surprise mode — recipient notified on dispatch</span>
              </div>
            )}
          </div>
          <div className="w-full py-3 bg-gradient-to-r from-brand to-brand-deep text-white rounded-2xl font-bold text-sm text-center">
            Contribute Now
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Step 6: Launch ──────────────────────────────────────────────────────────
function StepLaunch({
  data,
  poolSlug,
}: {
  data: PoolDraftState;
  poolSlug: string;
}) {
  const poolTitle = data.title || `Gift Pool for ${data.recipientName}`;
  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/pool/${poolSlug}`
      : `/pool/${poolSlug}`;
  const whatsappText = `🎁 *${poolTitle}*\n\nHelp us celebrate ${data.recipientName}! We're pooling KES ${data.targetAmount.toLocaleString()} for their gift.\n\n👇 Chip in here:\n${shareUrl}`;

  return (
    <div className="space-y-5 text-center">
      <div className="w-20 h-20 rounded-full bg-success/10 flex items-center justify-center mx-auto">
        <CheckCircle2 className="w-10 h-10 text-success" />
      </div>
      <div>
        <h3 className="font-display text-2xl font-bold text-brand-deep">
          Your pool is live!
        </h3>
        <p className="text-brand-deep/60 mt-1 text-sm">
          Copy the link, send on WhatsApp, or email contributors to start collecting
        </p>
      </div>

      <ShareSendPanel
        url={shareUrl}
        title="Invite Contributors"
        whatsappText={whatsappText}
        emailSubject={`Join us for ${data.recipientName}'s gift pool`}
        emailBody={`Hi!\n\nWe're putting together a group gift for ${data.recipientName} (${poolTitle}). Target: KES ${data.targetAmount.toLocaleString()}.\n\nChip in easily via M-Pesa or card here:\n${shareUrl}`}
      />

      <div className="grid grid-cols-2 gap-3 pt-1">
        <a
          href={`/pool/${poolSlug}/manage`}
          className="flex items-center justify-center gap-2 py-3 px-4 bg-brand text-white rounded-2xl font-semibold text-sm hover:bg-brand-dark transition-colors"
        >
          <Target className="w-4 h-4" /> Organizer Dashboard
        </a>
        <a
          href={`/pool/${poolSlug}`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-2 py-3 px-4 bg-brand/5 text-brand-deep border border-brand/15 rounded-2xl font-semibold text-sm hover:bg-brand/10 transition-colors"
        >
          <Eye className="w-4 h-4" /> View Pool Page
        </a>
      </div>
    </div>
  );
}

// ─── Main Wizard ─────────────────────────────────────────────────────────────
export default function CreatePoolPage() {
  const router = useRouter();
  const [data, setData] = useState<PoolDraftState>(createDefaultPoolDraft);
  const [step, setStep] = useState(1);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [poolSlug, setPoolSlug] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [authState, setAuthState] = useState<"loading" | "signed_in" | "anonymous">(
    "loading"
  );

  // Hydrate saved draft when returning from /shop?poolPick=...
  useEffect(() => {
    const resume = new URLSearchParams(window.location.search).get("resume");
    const saved = loadPoolDraft();
    if (resume) {
      setData(saved);
      setStep(Number(resume) || saved.step || 2);
    } else if (saved.recipientName || saved.selectedItems.length > 0) {
      setData(saved);
    }
    setDraftHydrated(true);
  }, []);

  // Persist draft automatically while editing steps 1-5
  useEffect(() => {
    if (!draftHydrated || step >= 6) return;
    savePoolDraft({ ...data, step });
  }, [data, step, draftHydrated]);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: auth }) => {
      setAuthState(auth.user ? "signed_in" : "anonymous");
    });
  }, []);

  const set = useCallback((key: keyof PoolDraftState, value: unknown) => {
    setData((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleOpenFullShop = (target: string) => {
    savePoolDraft({ ...data, step: 2 });
    router.push(`/shop?poolPick=${encodeURIComponent(target)}`);
  };

  const canNext = () => {
    if (step === 1) {
      if (!data.recipientName.trim()) return false;
      if (data.occasion === "✨ Other / Custom" && !data.customOccasion.trim())
        return false;
      return true;
    }
    if (step === 2) {
      if (data.isPollMode) {
        return (
          data.pollOptions.filter((o) => o.name.trim() && o.price > 0).length >= 2
        );
      }
      return data.giftName.trim().length > 0 && data.giftPrice > 0;
    }
    if (step === 3) return data.targetAmount > 0 && Boolean(data.deadline);
    return true;
  };

  const handleLaunch = async () => {
    setLoading(true);
    setError("");
    try {
      const occasionLabel =
        data.occasion === "✨ Other / Custom"
          ? data.customOccasion.trim() || undefined
          : data.occasion
          ? stripLeadingEmoji(data.occasion)
          : undefined;

      const payload: Record<string, unknown> = {
        recipientName: data.recipientName.trim(),
        ...(data.recipientPhoto ? { recipientPhotoUrl: data.recipientPhoto } : {}),
        occasion: occasionLabel,
        title: (data.title || `Gift Pool for ${data.recipientName}`).trim(),
        description: data.description.trim() || undefined,
        targetAmount: Number(data.targetAmount),
        minContribution: Math.max(1, Number(data.minContribution) || 50),
        overTargetBehaviour: data.overTargetBehaviour,
        expiresAt: new Date(data.deadline + "T23:59:59").toISOString(),
        privacyMode: data.privacyMode,
        surpriseMode: data.surpriseMode,
        ghostModeAllowed: data.ghostModeAllowed,
        isPollMode: data.isPollMode,
      };

      if (data.isPollMode) {
        const validOptions = data.pollOptions
          .filter((o) => o.name.trim() && Number(o.price) > 0)
          .map((o, idx) => ({
            id: `opt-${idx + 1}`,
            name: o.name.trim(),
            price: Number(o.price),
            ...(o.imageUrl ? { imageUrl: o.imageUrl } : {}),
            ...(o.description ? { description: o.description } : {}),
          }));
        payload.giftName = `Vote: ${validOptions.map((o) => o.name).join(" vs ")}`;
        payload.giftPrice = Math.max(...validOptions.map((o) => o.price));
        payload.pollOptions = validOptions;
      } else {
        payload.giftName = data.giftName.trim();
        payload.giftPrice = Number(data.giftPrice);
        if (data.giftImageUrl) payload.giftImageUrl = data.giftImageUrl;
        if (data.giftProductId) payload.giftProductId = data.giftProductId;
        if (data.selectedItems.length > 0) payload.selectedItems = data.selectedItems;
      }

      const res = await fetch("/api/pools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg =
          typeof json.error === "string"
            ? json.error
            : "Could not finalize pool. Please check your details and try again.";
        throw new Error(msg);
      }
      clearPoolDraft();
      setPoolSlug(json.pool.slug);
      setStep(6);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const stepComponents: Record<number, React.ReactNode> = {
    1: <StepRecipient data={data} set={set} />,
    2: (
      <StepGift
        data={data}
        setData={setData}
        set={set}
        onOpenFullShop={handleOpenFullShop}
      />
    ),
    3: <StepPoolSetup data={data} set={set} />,
    4: <StepPrivacy data={data} set={set} />,
    5: <StepPreview data={data} />,
    6: <StepLaunch data={data} poolSlug={poolSlug} />,
  };

  const currentStep = STEPS[step - 1];

  if (authState === "loading") {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#FFF5F8] to-[#FDF8F4] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-brand border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (authState === "anonymous") {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#FFF5F8] to-[#FDF8F4] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-black/6 shadow-sm p-8 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-brand/10 flex items-center justify-center">
            <UserRound className="w-7 h-7 text-brand" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-brand-deep">
              An account is needed to organise a pool
            </h1>
            <p className="text-sm text-brand-muted mt-2">
              You&apos;ll be the organiser — you pick the gift, invite contributors and track progress. Anyone can contribute to a pool without an account.
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <a
              href="/login?mode=signup&next=/pool/create"
              className="w-full bg-brand text-white font-bold text-sm py-3 rounded-xl hover:bg-brand-dark transition-all"
            >
              Create account
            </a>
            <a
              href="/login?next=/pool/create"
              className="w-full bg-white text-brand-deep border border-surface-border font-bold text-sm py-3 rounded-xl hover:border-brand/40 transition-colors"
            >
              Sign in
            </a>
          </div>
          <p className="text-xs text-brand-muted">
            Want to contribute to someone&apos;s pool instead?{" "}
            <button
              onClick={() => router.push("/pool")}
              className="text-brand underline font-semibold"
            >
              Browse pools
            </button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFF5F8] to-[#FDF8F4]">
      <div className="max-w-xl mx-auto px-4 pt-12 pb-28">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-brand/5 rounded-full border border-brand/10 mb-4">
            <Gift className="w-4 h-4 text-brand" />
            <span className="text-xs font-semibold text-brand uppercase tracking-widest">
              Gift Pool
            </span>
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-brand-deep">
            Create a Gift Pool
          </h1>
          <p className="text-brand-deep/60 mt-2 text-sm">
            Gather friends &amp; family to gift something extraordinary
          </p>
        </div>

        {/* Step Indicator */}
        {step < 6 && (
          <div className="flex items-center justify-center gap-1 mb-8">
            {STEPS.slice(0, 5).map((s, i) => (
              <div key={s.id} className="flex items-center">
                <button
                  type="button"
                  onClick={() => i < step - 1 && setStep(s.id)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 text-xs font-bold ${
                    s.id === step
                      ? "bg-brand text-white scale-110 shadow-md"
                      : s.id < step
                      ? "bg-brand/20 text-brand cursor-pointer hover:bg-brand/30"
                      : "bg-brand/5 text-brand-deep/30"
                  }`}
                >
                  {s.id < step ? "✓" : s.id}
                </button>
                {i < 4 && (
                  <div
                    className={`w-6 h-0.5 mx-1 transition-colors duration-500 ${
                      s.id < step ? "bg-brand/30" : "bg-brand/10"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Step Card */}
        <div className="bg-white rounded-3xl shadow-card p-6 md:p-8">
          {step < 6 && (
            <div className="flex items-center gap-3 mb-6 pb-4 border-b border-brand/5">
              <div className="w-10 h-10 rounded-2xl bg-brand/10 flex items-center justify-center">
                <currentStep.icon className="w-5 h-5 text-brand" />
              </div>
              <div>
                <p className="text-xs font-bold text-brand/60 uppercase tracking-widest">
                  Step {step} of 5
                </p>
                <h2 className="font-display text-xl font-bold text-brand-deep">
                  {currentStep.desc}
                </h2>
              </div>
            </div>
          )}

          {stepComponents[step]}

          {error && (
            <p className="mt-4 text-red-600 text-sm text-center font-medium">
              {error}
            </p>
          )}
        </div>

        {/* Navigation */}
        {step < 6 && (
          <div className="flex justify-between mt-6">
            <button
              type="button"
              onClick={() => step > 1 && setStep((s) => s - 1)}
              className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-semibold text-sm transition-all ${
                step === 1
                  ? "opacity-0 pointer-events-none"
                  : "text-brand-deep/60 hover:text-brand-deep hover:bg-brand/5"
              }`}
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>

            {step < 5 ? (
              <button
                type="button"
                onClick={() => canNext() && setStep((s) => s + 1)}
                disabled={!canNext()}
                className="flex items-center gap-2 px-6 py-3 bg-brand text-white rounded-2xl font-semibold text-sm hover:bg-brand-dark transition-all shadow-md hover:shadow-lg disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLaunch}
                disabled={loading}
                className="flex items-center gap-2 px-7 py-3 bg-gradient-to-r from-brand to-brand-dark text-white rounded-2xl font-bold text-sm hover:shadow-lg transition-all disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Launching…
                  </>
                ) : (
                  <>
                    Launch Gift Pool <Sparkles className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
