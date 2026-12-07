"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Check,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Clock,
  Gift,
  PartyPopper,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { formatKsh } from "@/lib/utils";
import { ShareSendPanel } from "@/components/ui/ShareSendPanel";
import GiftCardPreview, { type GiftCardStyle } from "@/components/gift-cards/GiftCardPreview";

interface GiftCardShareInfo {
  code?: string;
  recipient_name?: string | null;
  recipient_phone?: string | null;
  recipient_email?: string | null;
  initial_amount?: number | null;
  status?: string | null;
  send_date?: string | null;
  style?: GiftCardStyle | null;
  message?: string | null;
  sender_name?: string | null;
}

interface PaymentSuccessCardProps {
  orderId?: string;
  isGiftCard?: boolean;
  isPool?: boolean;
  initialGiftCard?: GiftCardShareInfo | null;
  initialOrder?: {
    id?: string;
    total_amount?: number;
    status?: string;
    recipient_name?: string;
    recipient_phone?: string;
    recipient_pin_requested?: boolean;
    mpesa_receipt_number?: string;
    pesapal_tracking_id?: string;
    created_at?: string;
  } | null;
}

type ConfirmState = "verifying" | "confirmed" | "failed";

const PAID_ORDER_STATUSES = new Set([
  "processing",
  "wrapped",
  "dispatched",
  "delivered",
  "completed",
  "paid",
]);

export default function PaymentSuccessCard({
  orderId,
  isGiftCard = false,
  isPool = false,
  initialOrder,
  initialGiftCard,
}: PaymentSuccessCardProps) {
  const [copied, setCopied] = useState(false);
  const [giftCard, setGiftCard] = useState<GiftCardShareInfo | null>(initialGiftCard ?? null);
  const [receiptNumber, setReceiptNumber] = useState<string | null>(
    initialOrder?.mpesa_receipt_number ?? null
  );
  const [channel, setChannel] = useState<string | null>(null);
  const [paidAmount, setPaidAmount] = useState<number | null>(
    initialOrder?.total_amount
      ? Number(initialOrder.total_amount)
      : initialGiftCard?.initial_amount
      ? Number(initialGiftCard.initial_amount)
      : null
  );
  const confettiFiredRef = useRef(false);

  const initialState: ConfirmState = (() => {
    if (
      isGiftCard &&
      (initialGiftCard?.status === "active" || initialGiftCard?.status === "scheduled")
    ) {
      return "confirmed";
    }
    const s = initialOrder?.status;
    if (s && PAID_ORDER_STATUSES.has(s)) return "confirmed";
    if (s === "failed" || s === "cancelled") return "failed";
    return orderId ? "verifying" : "failed";
  })();

  const [confirmState, setConfirmState] = useState<ConfirmState>(initialState);
  const [checkingNow, setCheckingNow] = useState(false);

  const cleanOrderId = orderId?.startsWith("multi-")
    ? orderId.replace("multi-", "").split(",")[0]?.trim()
    : orderId;
  const trackingRef = initialOrder?.pesapal_tracking_id || orderId;

  const fireCelebration = () => {
    if (confettiFiredRef.current) return;
    confettiFiredRef.current = true;
    try {
      window.localStorage.removeItem("touchgift_cart");
    } catch {}
    import("canvas-confetti")
      .then((mod) => {
        const confetti = mod.default;
        confetti({
          particleCount: 70,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#9B1B5A", "#D4A853", "#10B981", "#F59E0B", "#FFFFFF"],
        });
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (confirmState === "confirmed") {
      fireCelebration();
    }
  }, [confirmState]);

  const checkLivePaystack = async () => {
    if (!trackingRef) return;
    setCheckingNow(true);
    try {
      const res = await fetch(
        `/api/payment/status?trackingId=${encodeURIComponent(trackingRef)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.receiptNumber) setReceiptNumber(data.receiptNumber);
        if (data.channel) setChannel(data.channel);
        if (typeof data.amount === "number" && data.amount > 0) {
          setPaidAmount(data.amount);
        }
        if (data.giftCard) {
          setGiftCard(data.giftCard);
        }
        if (data.status === "completed") {
          setConfirmState("confirmed");
        } else if (data.status === "failed") {
          setConfirmState("failed");
        }
      }
    } finally {
      setCheckingNow(false);
    }
  };

  useEffect(() => {
    if (!trackingRef || confirmState === "confirmed" || confirmState === "failed") {
      return;
    }

    let cancelled = false;
    const start = Date.now();
    const run = async () => {
      if (cancelled) return;
      await checkLivePaystack();
    };
    void run();

    const timer = setInterval(() => {
      if (cancelled || Date.now() - start > 36000) {
        clearInterval(timer);
        return;
      }
      void run();
    }, 2500);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackingRef, confirmState]);

  const handleCopy = () => {
    const val = receiptNumber || orderId;
    if (!val) return;
    navigator.clipboard?.writeText(val);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full max-w-xl mx-auto px-4 py-8">
      <div className="bg-white/95 dark:bg-[#1a0f1d]/95 backdrop-blur-2xl border border-black/8 dark:border-gold/30 rounded-3xl p-6 sm:p-10 shadow-[0_20px_60px_rgba(0,0,0,0.25)] text-center relative overflow-hidden">
        {/* Status Icon */}
        <div className="relative w-24 h-24 mx-auto mb-6 flex items-center justify-center">
          {confirmState === "confirmed" ? (
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-emerald-600 to-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/30 relative z-10 border border-emerald-300/40 text-white">
              {isGiftCard ? (
                <Gift className="w-8 h-8" aria-hidden="true" />
              ) : isPool ? (
                <PartyPopper className="w-8 h-8" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-10 h-10" strokeWidth={2.5} />
              )}
            </div>
          ) : confirmState === "verifying" ? (
            <div className="w-20 h-20 rounded-3xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-600 relative z-10">
              <Clock className="w-9 h-9 animate-pulse" />
            </div>
          ) : (
            <div className="w-20 h-20 rounded-3xl bg-red-500/15 border border-red-400/40 flex items-center justify-center text-red-600 relative z-10">
              <AlertTriangle className="w-9 h-9" />
            </div>
          )}
        </div>

        {/* Badge */}
        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-3 border ${
            confirmState === "confirmed"
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400"
              : confirmState === "verifying"
              ? "bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-300"
              : "bg-red-500/10 border-red-500/25 text-red-700 dark:text-red-400"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          {confirmState === "verifying"
            ? "Verifying with Paystack…"
            : confirmState === "failed"
            ? "Payment Not Completed"
            : isGiftCard
            ? "Gift Card Activated"
            : isPool
            ? "Contribution Confirmed"
            : "Payment Verified & Confirmed"}
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-brand-deep dark:text-white tracking-tight">
          {confirmState === "verifying"
            ? "Confirming Your Payment…"
            : confirmState === "failed"
            ? "Payment Was Not Completed"
            : isGiftCard
            ? "Your Gift Card Is Ready!"
            : isPool
            ? "Thank You for Contributing!"
            : "Order Paid & Confirmed!"}
        </h1>

        <p className="text-sm sm:text-base text-gray-600 dark:text-white/80 mt-2 max-w-md mx-auto leading-relaxed">
          {confirmState === "verifying"
            ? "Waiting for Paystack to confirm your M-Pesa or card settlement. This usually takes a few seconds."
            : confirmState === "failed"
            ? "No confirmed charge was received. Your gift will not be packed or dispatched unless payment succeeds."
            : isGiftCard
            ? giftCard?.status === "scheduled"
              ? `Payment verified. Your gift card is scheduled to auto-deliver on ${giftCard.send_date}.`
              : "Your gift card is active and ready to be shared with the recipient."
            : isPool
            ? "Your contribution has been verified by Paystack and added to the gift pool balance."
            : "Payment confirmed by Paystack. Our Nairobi fulfillment desk has locked your order in queue and will upload a photo before dispatch."}
        </p>

        {/* Receipt Block */}
        {(orderId || paidAmount) && (
          <div className="mt-7 bg-gray-50/80 dark:bg-white/[0.04] border border-black/6 dark:border-white/10 rounded-2xl p-5 text-left space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-black/5 dark:border-white/8">
              <span className="text-xs font-semibold text-brand-muted uppercase tracking-wider">
                {confirmState === "confirmed" ? "Total Paid" : "Order Amount"}
              </span>
              <span className="font-display text-xl sm:text-2xl font-bold text-brand-deep dark:text-gold-light">
                {paidAmount ? formatKsh(paidAmount) : "Pending"}
              </span>
            </div>

            {(receiptNumber || orderId) && (
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-brand-muted">
                  {receiptNumber ? "Paystack Receipt" : "Reference"}
                </span>
                <div className="flex items-center gap-2">
                  <code className="font-mono text-brand-deep dark:text-white bg-black/5 dark:bg-white/10 px-2.5 py-1 rounded-lg select-all max-w-[200px] sm:max-w-none truncate">
                    {receiptNumber || orderId}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopy}
                    aria-label="Copy receipt or reference"
                    className="p-1.5 rounded-lg bg-white dark:bg-white/10 border border-black/5 dark:border-white/10 text-brand-muted hover:text-brand-deep transition-colors"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-brand-muted">Settlement Status</span>
              <span
                className={`font-semibold flex items-center gap-1.5 ${
                  confirmState === "confirmed"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : confirmState === "verifying"
                    ? "text-amber-600"
                    : "text-red-600"
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                {confirmState === "confirmed"
                  ? `Confirmed via Paystack${channel ? ` (${channel})` : ""}`
                  : confirmState === "verifying"
                  ? "Checking Paystack live…"
                  : "Unpaid / Incomplete"}
              </span>
            </div>

            {initialOrder?.recipient_name && (
              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-brand-muted">Delivering To</span>
                <span className="font-semibold text-brand-deep dark:text-white">
                  {initialOrder.recipient_name}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Fulfillment Journey Stepper */}
        {!isGiftCard && !isPool && confirmState !== "failed" && (
          <div className="mt-6 text-left border-t border-black/5 dark:border-white/8 pt-5">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-muted mb-4">
              Fulfillment Journey
            </p>
            <div className="space-y-3">
              {[
                {
                  title: "Payment Verified",
                  desc:
                    confirmState === "confirmed"
                      ? "Confirmed via Paystack — cleared for gift prep"
                      : "Waiting for Paystack transaction verification",
                  status: confirmState === "confirmed" ? "done" : "current",
                },
                {
                  title: "Curation & Wrapping",
                  desc: "Handcrafted and inspected by our team",
                  status: confirmState === "confirmed" ? "current" : "upcoming",
                },
                {
                  title: "Quality Photo Proof",
                  desc: "You receive a photo before dispatch",
                  status: "upcoming",
                },
                {
                  title: "Out for Delivery",
                  desc: "Express Nairobi courier to recipient",
                  status: "upcoming",
                },
              ].map((step, idx) => (
                <div key={idx} className="flex items-start gap-3 text-xs">
                  <div className="mt-0.5">
                    {step.status === "done" ? (
                      <div className="w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center text-white">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </div>
                    ) : step.status === "current" ? (
                      <div className="w-4 h-4 rounded-full border-2 border-gold flex items-center justify-center">
                        <div className="w-1.5 h-1.5 rounded-full bg-gold animate-ping" />
                      </div>
                    ) : (
                      <div className="w-4 h-4 rounded-full border border-gray-300 dark:border-white/20" />
                    )}
                  </div>
                  <div>
                    <p
                      className={`font-semibold ${
                        step.status === "current"
                          ? "text-gold-dark dark:text-gold-light"
                          : step.status === "done"
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-brand-muted"
                      }`}
                    >
                      {step.title}
                    </p>
                    <p className="text-[12px] text-gray-500 dark:text-white/50">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Gift Card Live Preview + 3-Channel Share Panel */}
        {confirmState === "confirmed" && isGiftCard && giftCard?.code && (
          <div className="mt-6 text-left space-y-5">
            <div className="max-w-[380px] mx-auto">
              <GiftCardPreview
                amount={Number(giftCard.initial_amount ?? paidAmount ?? 0)}
                recipientName={giftCard.recipient_name || "Recipient"}
                senderName={giftCard.sender_name || "A friend"}
                message={giftCard.message || ""}
                code={giftCard.code}
                style={giftCard.style ?? undefined}
              />
            </div>
            <ShareSendPanel
              variant="light"
              title="Send Digital Gift Card"
              url={`${typeof window !== "undefined" ? window.location.origin : "https://touchgiftshop.co.ke"}/gift-cards/view/${giftCard.code}`}
              defaultPhone={giftCard.recipient_phone ?? ""}
              defaultEmail={giftCard.recipient_email ?? ""}
              whatsappText={`🎁 Hi ${giftCard.recipient_name || "there"}! I sent you a KSh ${Number(giftCard.initial_amount ?? paidAmount ?? 0).toLocaleString()} TouchGift digital gift card!\n\nOpen & redeem it here:\n${typeof window !== "undefined" ? window.location.origin : "https://touchgiftshop.co.ke"}/gift-cards/view/${giftCard.code}`}
              emailSubject={`You received a TouchGift Gift Card (${giftCard.code})!`}
              emailBody={`Hi ${giftCard.recipient_name || "there"},\n\nI sent you a KSh ${Number(giftCard.initial_amount ?? paidAmount ?? 0).toLocaleString()} TouchGift digital gift card.\n\nOpen and redeem it here:\n${typeof window !== "undefined" ? window.location.origin : "https://touchgiftshop.co.ke"}/gift-cards/view/${giftCard.code}\n\nGift Card Code: ${giftCard.code}`}
            />
          </div>
        )}

        {/* Primary Action Buttons */}
        <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
          {confirmState === "verifying" && (
            <button
              type="button"
              disabled={checkingNow}
              onClick={checkLivePaystack}
              className="px-6 py-3.5 bg-[#9B1B5A] text-white rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2 min-h-[46px]"
            >
              <RefreshCw className={`w-4 h-4 ${checkingNow ? "animate-spin" : ""}`} />
              Check Payment Now
            </button>
          )}

          {confirmState === "failed" && (
            <Link
              href="/checkout?cart=true"
              className="px-6 py-3.5 bg-[#9B1B5A] text-white rounded-2xl font-bold text-sm text-center min-h-[46px] inline-flex items-center justify-center"
            >
              Retry Checkout →
            </Link>
          )}

          {confirmState === "confirmed" &&
            (isGiftCard ? (
              <Link
                href="/gift-cards"
                className="px-6 py-3.5 bg-gradient-to-r from-gold to-gold-light text-brand-deep rounded-2xl font-bold text-sm shadow-gold text-center"
              >
                View Gift Cards →
              </Link>
            ) : isPool ? (
              <Link
                href="/gift-lab"
                className="px-6 py-3.5 bg-gradient-to-r from-gold to-gold-light text-brand-deep rounded-2xl font-bold text-sm shadow-gold text-center"
              >
                Explore Gift Lab →
              </Link>
            ) : (
              <Link
                href={cleanOrderId ? `/orders/${cleanOrderId}` : "/orders"}
                className="px-6 py-3.5 bg-gradient-to-r from-gold to-gold-light text-brand-deep rounded-2xl font-bold text-sm shadow-gold text-center flex items-center justify-center gap-2"
              >
                <span>Track Your Order</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ))}

          <Link
            href="/shop"
            className="px-6 py-3.5 bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-brand-deep dark:text-white rounded-2xl font-semibold text-sm transition-all text-center"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
