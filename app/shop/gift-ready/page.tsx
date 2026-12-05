"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, ArrowRight, Gift } from "lucide-react";
import { ShareSendPanel } from "@/components/ui/ShareSendPanel";

export default function GiftReadyPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug");

  useEffect(() => {
    if (!slug) {
      router.push("/shop");
    }
  }, [slug, router]);

  if (!slug) return null;

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/open/${slug}`
      : `https://touchgiftshop.co.ke/open/${slug}`;
  const whatsappMsg = `I just sent you a gift! 🎁✨\nTap the link to unbox it and tell us where to deliver it:\n${shareUrl}`;

  return (
    <div className="min-h-screen bg-[#0A0508] text-white flex flex-col items-center justify-center px-4 py-12 relative overflow-hidden">
      {/* Ambient Glows */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[400px] bg-rose-500/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[300px] h-[300px] bg-pink-500/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-md w-full relative z-10 text-center space-y-6">
        <div className="w-20 h-20 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex items-center justify-center mx-auto shadow-[0_0_40px_rgba(16,185,129,0.2)]">
          <CheckCircle2 className="w-10 h-10 text-emerald-400" />
        </div>

        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300 bg-rose-500/10 border border-rose-500/20 px-3 py-1 rounded-full mb-3">
            <Gift className="w-3.5 h-3.5" /> Magic Unboxing Ready
          </div>
          <h1 className="font-display text-3xl font-bold mb-2">Gift Secured!</h1>
          <p className="text-white/60 text-sm leading-relaxed">
            Your payment succeeded. Paste your recipient&apos;s phone number to send their surprise unboxing link directly on WhatsApp, email it, or copy the link.
          </p>
        </div>

        <div className="text-left">
          <ShareSendPanel
            variant="dark"
            url={shareUrl}
            title="Send the Magic Unboxing Link"
            whatsappText={whatsappMsg}
            emailSubject="I sent you a surprise gift on TouchGift!"
            emailBody={`Hi!\n\nI just picked out a gift for you on TouchGift. Tap the link below to unbox it and share where we should deliver it:\n\n${shareUrl}`}
          />
        </div>

        <button
          onClick={() => router.push("/shop")}
          className="text-white/50 text-sm font-semibold hover:text-white transition-colors flex items-center justify-center gap-1 mx-auto"
        >
          Back to Shop <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
