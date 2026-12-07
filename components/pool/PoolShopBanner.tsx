"use client";

import Link from "next/link";
import { ArrowLeft, Gift, ShoppingBag } from "lucide-react";
import { formatKsh } from "@/lib/utils";
import type { PoolDraftState } from "@/lib/pool-draft";

interface PoolShopBannerProps {
  target: string;
  draft: PoolDraftState | null;
}

export function PoolShopBanner({ target, draft }: PoolShopBannerProps) {
  const isPoll = target.startsWith("poll-");
  const optNum = isPoll ? Number(target.replace("poll-", "")) + 1 : 0;
  const recipient = draft?.recipientName?.trim() || "your recipient";
  const count = draft?.selectedItems?.reduce((s, i) => s + (i.quantity || 1), 0) ?? 0;
  const total =
    draft?.selectedItems?.reduce((s, i) => s + i.price * (i.quantity || 1), 0) ?? 0;

  return (
    <div className="sticky top-[68px] z-30 mb-6 rounded-2xl bg-brand-deep text-white px-4 py-3.5 shadow-lg border border-brand/30 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
          <Gift className="w-4 h-4 text-gold" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-gold">
            {isPoll
              ? `Picking Vote Option ${optNum} for ${recipient}'s Pool`
              : `Curating Gifts for ${recipient}'s Pool`}
          </p>
          <p className="text-xs text-white/80 truncate">
            {isPoll
              ? "Click “+ Pick for Option” on any gift card below to set that vote option."
              : count > 0
              ? `${count} item${count > 1 ? "s" : ""} selected (${formatKsh(total)}) — add more or return to finish`
              : "Click “+ Add to Pool” on one or multiple items you want to pool together."}
          </p>
        </div>
      </div>

      <Link
        href="/pool/create?resume=2"
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold text-brand-deep text-xs font-bold hover:bg-gold-light transition-colors shrink-0"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <ShoppingBag className="w-3.5 h-3.5" />
        {count > 0 && !isPoll ? `Done (${count}) · Back to Pool` : "Back to Pool Setup"}
      </Link>
    </div>
  );
}
