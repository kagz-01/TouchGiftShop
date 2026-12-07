import { Metadata } from "next";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase";
import GiftCardRecipientView from "@/components/gift-cards/GiftCardRecipientView";
import { Hourglass } from "lucide-react";

interface Props {
  params: { code: string };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const code = params.code.toUpperCase();
  const { data } = await supabaseAdmin
    .from("gift_cards")
    .select("recipient_name, initial_amount")
    .eq("code", code)
    .maybeSingle();

  if (!data) {
    return { title: "Gift Card Not Found · TouchGift" };
  }

  return {
    title: `🎁 A Gift Card for ${data.recipient_name} · TouchGift`,
    description: `Someone sent you a KSh ${data.initial_amount.toLocaleString()} TouchGift gift card. Open to reveal your code.`,
    openGraph: {
      title: `🎁 You've received a gift card!`,
      description: `A KSh ${data.initial_amount.toLocaleString()} TouchGift card is waiting for you.`,
    },
  };
}

export default async function GiftCardViewPage({ params }: Props) {
  const code = params.code.toUpperCase();

  const { data: card } = await supabaseAdmin
    .from("gift_cards")
    .select(
      "id, code, initial_amount, balance, status, expires_at, recipient_name, sender_name, message, style"
    )
    .eq("code", code)
    .maybeSingle();

  if (!card) notFound();

  // Don't expose pending or scheduled cards
  if (card.status === "pending_payment" || card.status === "scheduled") {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center max-w-sm">
          <Hourglass className="w-10 h-10 mx-auto mb-4 text-brand-muted" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-theme-heading mb-2">
            Almost ready…
          </h1>
          <p className="text-theme-muted text-sm">
            This gift card is being prepared. Check back shortly.
          </p>
        </div>
      </div>
    );
  }

  const { data: redemptions } = await supabaseAdmin
    .from("gift_card_redemptions")
    .select("id, order_id, amount, created_at, reversed_at")
    .eq("gift_card_id", card.id)
    .order("created_at", { ascending: false })
    .limit(20);

  const isExpired =
    card.expires_at && new Date(card.expires_at) < new Date();

  return (
    <GiftCardRecipientView
      code={card.code}
      amount={Number(card.initial_amount)}
      balance={Number(card.balance)}
      recipientName={card.recipient_name}
      senderName={card.sender_name}
      message={card.message}
      style={card.style}
      expiresAt={card.expires_at}
      isExpired={!!isExpired}
      redemptions={(redemptions ?? []).map((r) => ({
        id: r.id,
        orderRef: r.order_id ? `#${String(r.order_id).slice(0, 8)}` : "Order",
        amount: Number(r.amount),
        createdAt: r.created_at,
        reversedAt: r.reversed_at,
      }))}
    />
  );
}
