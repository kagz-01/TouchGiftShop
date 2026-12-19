import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabase";

export const ORDER_RESOLUTIONS_KEY = "order_resolutions";

export type ResolutionOutcomeType =
  | "swap_even"
  | "swap_topup"
  | "swap_wallet"
  | "swap_giftcard"
  | "swap_refund"
  | "full_wallet"
  | "full_giftcard"
  | "full_refund";

export interface OrderResolutionOutcome {
  type: ResolutionOutcomeType;
  newProductId?: string;
  newProductName?: string;
  newPrice?: number;
  diffAmount?: number;
  bonusAmount?: number;
  giftCardCode?: string;
  pendingTopupRef?: string;
  summary: string;
}

export interface OrderResolution {
  orderId: string;
  token: string;
  status: "open" | "awaiting_topup" | "resolved";
  reason: string;
  suggestedProductIds: string[];
  allowBrowseAll: boolean;
  complimentaryTouch: string | null;
  walletBonusPercent: number;
  createdAt: string;
  resolvedAt?: string;
  outcome?: OrderResolutionOutcome;
}

export async function getAllOrderResolutions(): Promise<Record<string, OrderResolution>> {
  try {
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", ORDER_RESOLUTIONS_KEY)
      .maybeSingle();

    if (error || !data?.value || typeof data.value !== "object" || Array.isArray(data.value)) {
      return {};
    }
    return data.value as Record<string, OrderResolution>;
  } catch {
    return {};
  }
}

export async function getOrderResolution(orderId: string): Promise<OrderResolution | null> {
  const map = await getAllOrderResolutions();
  return map[orderId] ?? null;
}

export async function saveOrderResolution(entry: OrderResolution): Promise<void> {
  const map = await getAllOrderResolutions();
  const entries = Object.entries({
    ...map,
    [entry.orderId]: entry,
  }).slice(-300);

  await supabaseAdmin.from("site_settings").upsert(
    {
      key: ORDER_RESOLUTIONS_KEY,
      value: Object.fromEntries(entries),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );
}

export async function deleteOrderResolution(orderId: string): Promise<void> {
  const map = await getAllOrderResolutions();
  if (!(orderId in map)) return;
  delete map[orderId];
  await supabaseAdmin.from("site_settings").upsert(
    {
      key: ORDER_RESOLUTIONS_KEY,
      value: map,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );
}

export function generateResolutionToken(): string {
  return crypto.randomBytes(12).toString("hex");
}

function getPhoneVariants(raw: string): { canonical254: string; canonicalPlus: string } {
  const digits = raw.replace(/\D/g, "");
  const canonical254 = digits.startsWith("0") ? `254${digits.slice(1)}` : digits;
  const canonicalPlus = `+${canonical254}`;
  return { canonical254, canonicalPlus };
}

export async function creditUserWallet(args: {
  phone: string;
  amount: number;
  description: string;
  referenceType: string;
  referenceId: string;
}): Promise<{ newBalance: number }> {
  const credit = Math.max(0, Math.round(args.amount));
  const { canonical254, canonicalPlus } = getPhoneVariants(args.phone);

  const { data: existing } = await supabaseAdmin
    .from("user_wallets")
    .select("id, balance")
    .or(`phone.eq.${canonicalPlus},phone.eq.${canonical254}`)
    .maybeSingle();

  let walletId: string;
  let currentBalance = 0;

  if (existing) {
    walletId = existing.id;
    currentBalance = Number(existing.balance ?? 0);
    await supabaseAdmin
      .from("user_wallets")
      .update({
        balance: currentBalance + credit,
        updated_at: new Date().toISOString(),
      })
      .eq("id", walletId);
  } else {
    const { data: created, error: createErr } = await supabaseAdmin
      .from("user_wallets")
      .insert({
        phone: canonicalPlus,
        balance: credit,
        updated_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (createErr || !created) {
      throw new Error(createErr?.message || "Could not create customer wallet");
    }
    walletId = created.id;
  }

  await supabaseAdmin.from("wallet_transactions").insert({
    wallet_id: walletId,
    amount: credit,
    type: "credit",
    description: args.description,
    reference_type: args.referenceType,
    reference_id: args.referenceId,
  });

  return { newBalance: currentBalance + credit };
}

export async function createResolutionGiftCard(args: {
  amount: number;
  senderName: string;
  recipientName: string;
  recipientPhone: string;
  message: string;
}): Promise<{ code: string }> {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "TG-CARE-";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }

  const expiresAt = new Date();
  expiresAt.setMonth(expiresAt.getMonth() + 6);

  const { error } = await supabaseAdmin.from("gift_cards").insert({
    code,
    initial_amount: Math.round(args.amount),
    balance: Math.round(args.amount),
    sender_name: args.senderName || "TouchGift Concierge",
    recipient_name: args.recipientName || args.senderName || "Valued Customer",
    recipient_phone: args.recipientPhone || null,
    message: args.message,
    status: "active",
    expires_at: expiresAt.toISOString(),
  });

  if (error) {
    throw new Error(error.message || "Could not create gift card");
  }

  return { code };
}
