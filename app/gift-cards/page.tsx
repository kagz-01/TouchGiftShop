"use client";

import BackToHome from "@/components/ui/BackToHome";
import GiftCardShowcase from "@/components/gift-cards/GiftCardShowcase";
import { Sparkles } from "lucide-react";

export default function GiftCardsPage() {
  return (
    <div className="min-h-screen bg-[#FCF6F0] pb-16">
      {/* Compact Header */}
      <section className="text-center px-4 pt-6 pb-4">
        <BackToHome />
        <div className="inline-flex items-center gap-2 bg-white border border-brand/15 rounded-full px-3.5 py-1 mb-3 shadow-sm">
          <Sparkles className="w-3.5 h-3.5 text-[#9B1B5A]" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#9B1B5A]">
            Digital Gift Cards
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-4xl font-bold text-brand-deep mb-2">
          Give the <span className="text-[#9B1B5A]">Perfect Gift</span>
        </h1>
        <p className="text-brand-muted max-w-lg mx-auto text-xs sm:text-sm">
          Design a custom digital card in 5 quick steps, share via WhatsApp or Email, and spend any partial balance anytime for 3 months.
        </p>
      </section>

      {/* Main Studio */}
      <section>
        <GiftCardShowcase />
      </section>
    </div>
  );
}
