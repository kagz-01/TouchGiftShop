"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  ShoppingBag,
  Wallet,
  Share2,
  Receipt,
  Sparkles,
  Loader2,
  ArrowRight,
} from "lucide-react";
import GiftCardPreview, { type GiftCardStyle } from "@/components/gift-cards/GiftCardPreview";
import { ShareSendPanel } from "@/components/ui/ShareSendPanel";
import { formatKsh } from "@/lib/utils";

interface RedemptionEntry {
  id: string;
  order_ref: string;
  amount: number;
  created_at: string;
  reversed_at?: string | null;
  reversal_reason?: string | null;
}

interface LookupCard {
  code: string;
  balance: number;
  initial_amount: number;
  expires_at: string | null;
  created_at?: string | null;
  send_date?: string | null;
  recipient_name: string | null;
  sender_name: string | null;
  message?: string | null;
  status: string;
  style?: GiftCardStyle | null;
  is_anonymous?: boolean;
  is_expired?: boolean;
  is_usable?: boolean;
  redemptions?: RedemptionEntry[];
}

export default function GiftCardBalancePanel() {
  const router = useRouter();
  const [codeInput, setCodeInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [card, setCard] = useState<LookupCard | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [showShare, setShowShare] = useState(false);

  const handleLookup = async (e?: React.FormEvent, explicitCode?: string) => {
    e?.preventDefault();
    const clean = (explicitCode ?? codeInput).trim().toUpperCase();
    if (!clean || clean.length < 5) {
      setError("Enter a valid TouchGift code (e.g. TG-XXXX-XXXX).");
      return;
    }

    setLoading(true);
    setError("");
    setShowShare(false);

    try {
      const res = await fetch(`/api/gift-cards?code=${encodeURIComponent(clean)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok || !data?.card) {
        setCard(null);
        setError(data?.error || "We could not find a gift card with that code.");
      } else {
        setCard(data.card);
        setCodeInput(data.card.code);
      }
    } catch {
      setError("Network error while checking your credit balance.");
    } finally {
      setLoading(false);
    }
  };

  const handleShopWithCard = () => {
    if (!card) return;
    try {
      localStorage.setItem("touchgift_active_gift_card", card.code);
    } catch {}
    router.push("/shop");
  };

  const pctRemaining =
    card && card.initial_amount > 0
      ? Math.max(0, Math.min(100, Math.round((card.balance / card.initial_amount) * 100)))
      : 0;

  const viewUrl =
    typeof window !== "undefined" && card
      ? `${window.location.origin}/gift-cards/view/${card.code}`
      : card
      ? `https://touchgiftshop.co.ke/gift-cards/view/${card.code}`
      : "";

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-3xl border border-brand/12 shadow-[0_20px_50px_rgba(94,15,51,0.08)] p-5 sm:p-8 space-y-6">
        <div className="text-center max-w-lg mx-auto space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-brand/8 border border-brand/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand">
            <Sparkles className="w-3.5 h-3.5" /> Live Credit Lookup
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-brand-deep">
            Check Gift Card Balance &amp; Credits
          </h2>
          <p className="text-xs sm:text-sm text-brand-muted">
            Unused credit automatically stays live on your card after every order. Check remaining credit, inspect usage history, or apply directly at checkout.
          </p>
        </div>

        {/* Lookup input */}
        <form onSubmit={handleLookup} className="max-w-lg mx-auto">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-brand-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Enter code (e.g. TG-7K2M-9P4Q)"
                aria-label="Gift card code"
                className="w-full pl-11 pr-4 py-3.5 rounded-2xl border-2 border-brand/15 bg-[#FCF6F0]/50 font-mono text-sm font-bold tracking-wider text-brand-deep placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-brand-muted/60 focus:outline-none focus:border-[#9B1B5A]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3.5 rounded-2xl bg-[#9B1B5A] hover:bg-[#7C1447] text-white font-bold text-sm transition-colors inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Check Credits"}
            </button>
          </div>
          {error && (
            <p className="mt-2.5 text-xs font-semibold text-red-600 flex items-center gap-1.5" role="alert">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </p>
          )}
        </form>

        {/* Lookup result */}
        {card && (
          <div className="border-t border-brand/10 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Visual Card */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="max-w-[360px] mx-auto">
                <GiftCardPreview
                  amount={card.balance > 0 ? card.balance : card.initial_amount}
                  recipientName={card.recipient_name || "Recipient"}
                  senderName={card.sender_name || (card.is_anonymous ? "Anonymous" : "A friend")}
                  isAnonymous={card.is_anonymous}
                  message={card.message || ""}
                  code={card.code}
                  style={card.style ?? undefined}
                  flipped={flipped}
                  onFlip={() => setFlipped((v) => !v)}
                />
              </div>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setFlipped((v) => !v)}
                  className="text-xs font-semibold text-brand hover:underline"
                >
                  {flipped ? "Show Card Front" : "Flip to See Message & Terms"}
                </button>
              </div>
            </div>

            {/* Credit Breakdown & Actions */}
            <div className="lg:col-span-7 space-y-5">
              {/* Balance Hero */}
              <div className="rounded-2xl border border-brand/12 bg-[#FCF6F0] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-brand-muted">
                      Remaining Live Credit
                    </p>
                    <p className="font-display text-3xl sm:text-4xl font-bold text-brand-deep mt-0.5">
                      {formatKsh(card.balance)}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                      card.is_usable
                        ? "bg-emerald-500/15 text-emerald-700 border border-emerald-500/25"
                        : card.status === "scheduled"
                        ? "bg-amber-500/15 text-amber-800 border border-amber-500/25"
                        : card.status === "claimed"
                        ? "bg-sky-500/15 text-sky-800 border border-sky-500/25"
                        : "bg-red-500/10 text-red-700 border border-red-500/20"
                    }`}
                  >
                    {card.is_usable ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Active &amp; Redeemable
                      </>
                    ) : card.status === "scheduled" ? (
                      <>
                        <Clock className="w-3.5 h-3.5" /> Scheduled ({card.send_date})
                      </>
                    ) : card.status === "claimed" ? (
                      <>
                        <Wallet className="w-3.5 h-3.5" /> Claimed to Wallet
                      </>
                    ) : card.is_expired ? (
                      "Expired"
                    ) : card.balance <= 0 ? (
                      "Fully Redeemed"
                    ) : (
                      card.status
                    )}
                  </span>
                </div>

                {/* Credit Meter */}
                <div>
                  <div className="h-2 rounded-full bg-brand/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#9B1B5A] to-[#D4A853] transition-all duration-500"
                      style={{ width: `${pctRemaining}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-brand-muted mt-1.5">
                    <span>Original value: {formatKsh(card.initial_amount)}</span>
                    {card.expires_at && (
                      <span>
                        Expires {new Date(card.expires_at).toLocaleDateString("en-KE", { dateStyle: "medium" })}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {card.is_usable && (
                  <button
                    type="button"
                    onClick={handleShopWithCard}
                    className="py-3.5 px-4 rounded-2xl bg-[#9B1B5A] hover:bg-[#7C1447] text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Shop &amp; Apply Automatically</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}

                <Link
                  href={`/gift-cards/view/${card.code}`}
                  className="py-3.5 px-4 rounded-2xl border border-brand/20 bg-white hover:bg-brand/5 text-brand-deep font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Wallet className="w-4 h-4 text-brand" />
                  <span>{card.is_usable ? "Claim to Wallet / Unwrap" : "Open Card Details"}</span>
                </Link>
              </div>

              {/* Quick Share Toggle */}
              {card.status !== "pending_payment" && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowShare((s) => !s)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:underline"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    {showShare ? "Hide Sharing Options" : "Share / Send Card via WhatsApp or Email"}
                  </button>
                  {showShare && (
                    <div className="mt-3">
                      <ShareSendPanel
                        compact
                        title="Send or Forward This Gift Card"
                        url={viewUrl}
                        whatsappText={`🎁 Hi ${card.recipient_name || "there"}! Here is your KSh ${Number(card.balance > 0 ? card.balance : card.initial_amount).toLocaleString()} TouchGift digital gift card.\n\nOpen & redeem it here:\n${viewUrl}`}
                        emailSubject={`TouchGift Digital Gift Card (${card.code})`}
                        emailBody={`Hi ${card.recipient_name || "there"},\n\nOpen and redeem your TouchGift digital gift card here:\n${viewUrl}\n\nCode: ${card.code}`}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Redemption History */}
              <div className="rounded-2xl border border-brand/10 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-deep flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5 text-brand" />
                    Usage &amp; Credit History
                  </p>
                  <span className="text-[11px] text-brand-muted font-medium">
                    {card.redemptions?.length || 0} transaction{(card.redemptions?.length || 0) === 1 ? "" : "s"}
                  </span>
                </div>

                {!card.redemptions || card.redemptions.length === 0 ? (
                  <p className="text-xs text-brand-muted">
                    No redemptions yet — full balance is ready to spend across 700+ gifts.
                  </p>
                ) : (
                  <div className="divide-y divide-brand/8">
                    {card.redemptions.map((entry) => (
                      <div key={entry.id} className="py-2 flex items-center justify-between text-xs gap-2">
                        <div>
                          <p className="font-semibold text-brand-deep">
                            Order {entry.order_ref}
                            {entry.reversed_at && (
                              <span className="ml-2 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                                Refunded back
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-brand-muted">
                            {new Date(entry.created_at).toLocaleDateString("en-KE", { dateStyle: "medium" })}
                          </p>
                        </div>
                        <span
                          className={`font-bold ${
                            entry.reversed_at ? "text-emerald-700" : "text-brand-deep"
                          }`}
                        >
                          {entry.reversed_at ? "+" : "-"}
                          {formatKsh(entry.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
