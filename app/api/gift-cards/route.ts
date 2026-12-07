import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase";
import { createPaymentOrder } from "@/lib/payment";

/** Generates a cryptographically secure TG-XXXX-XXXX code */
function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0,O,I,1 for clarity
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const part1 = Array.from(bytes.slice(0, 4)).map((b) => chars[b % chars.length]).join("");
  const part2 = Array.from(bytes.slice(4)).map((b) => chars[b % chars.length]).join("");
  return `TG-${part1}-${part2}`;
}

/** 3- or 6-digit hex colour. */
const HEX = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Invalid hex colour");

const PurchaseInput = z.object({
  amount: z.number().min(500, "Minimum amount is KSh 500"),
  senderName: z.string().min(1).optional(),
  recipientName: z.string().min(1, "Recipient name is required"),
  recipientPhone: z
    .string()
    .regex(/^(\+?254|0)(7|1)\d{8}$/, "Invalid Kenyan phone number")
    .optional()
    .or(z.literal("")),
  recipientEmail: z.string().email("Invalid email address").optional().or(z.literal("")),
  deliveryMethods: z
    .array(z.enum(["email", "whatsapp", "sms"]))
    .max(3)
    .optional(),
  message: z.string().max(200, "Message cannot exceed 200 characters").optional(),
  isAnonymous: z.boolean().optional(),
  sendDate: z.string().optional(),
  // Card appearance. Colours & font are validated so a crafted payload cannot inject
  // arbitrary CSS (the values are inlined into CSS custom properties).
  style: z
    .object({
      theme: z.string().max(40).optional(),
      bg: HEX.optional(),
      accent: HEX.optional(),
      textPrimary: HEX.optional(),
      textSecondary: HEX.optional(),
      font: z.string().max(40).optional(),
    })
    .strict()
    .optional(),
});

// POST /api/gift-cards — purchase a gift card (creates pending card + Paystack payment)
export async function POST(req: Request) {
  const parsed = PurchaseInput.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const {
    amount,
    senderName,
    recipientName,
    recipientPhone,
    recipientEmail,
    deliveryMethods,
    message,
    isAnonymous,
    sendDate,
    style,
  } = parsed.data;

  // Normalize email and Kenyan phone cleanly so delivery works regardless of input format.
  const trimmedEmail = (recipientEmail ?? "").trim();
  const rawPhone = (recipientPhone ?? "").trim().replace(/[\s-]/g, "");
  const trimmedPhone = rawPhone
    ? rawPhone.startsWith("0")
      ? `+254${rawPhone.slice(1)}`
      : rawPhone.startsWith("254")
      ? `+${rawPhone}`
      : rawPhone
    : "";

  const effectiveSenderName = isAnonymous ? null : senderName ?? null;
  const resolvedMethods =
    deliveryMethods && deliveryMethods.length > 0
      ? deliveryMethods
      : [
          ...(trimmedEmail ? ["email"] : []),
          ...(trimmedPhone ? ["whatsapp", "sms"] : []),
        ];

  let code = generateCode();
  let attempts = 0;
  while (attempts < 5) {
    const { data: existing } = await supabaseAdmin
      .from("gift_cards")
      .select("id")
      .eq("code", code)
      .maybeSingle();
    if (!existing) break;
    code = generateCode();
    attempts++;
  }

  // Expires in 3 months from the send date (or today)
  const baseDate = sendDate ? new Date(sendDate) : new Date();
  const expiresAt = new Date(baseDate);
  expiresAt.setMonth(expiresAt.getMonth() + 3);

  // Always start as pending_payment so unpaid scheduled cards cannot fire before payment settles.
  const insertPayload: Record<string, unknown> = {
    code,
    initial_amount: amount,
    balance: 0,
    sender_name: effectiveSenderName,
    recipient_name: recipientName,
    recipient_phone: trimmedPhone || null,
    recipient_email: trimmedEmail || null,
    message: message || null,
    is_anonymous: Boolean(isAnonymous),
    expires_at: expiresAt.toISOString(),
    send_date: sendDate || null,
    delivery_methods: resolvedMethods,
    style: style || null,
    status: "pending_payment",
  };

  /** Pulls the column name out of a PostgREST "missing column" error. */
  const missingColumn = (msg: string): string | null => {
    const m =
      msg.match(/Could not find the '([^']+)' column/i) ??
      msg.match(/column "([^"]+)" does not exist/i) ??
      msg.match(/column ([a-z_]+) does not exist/i);
    return m ? m[1] : null;
  };

  let card: any = null;
  let lastError = "Failed to create gift card";
  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      const { data, error } = await supabaseAdmin
        .from("gift_cards")
        .insert(insertPayload)
        .select()
        .single();

      if (!error && data) {
        card = data;
        break;
      }

      lastError = error?.message ?? lastError;
      const col = error?.message ? missingColumn(error.message) : null;
      if (!col || !(col in insertPayload)) {
        return NextResponse.json({ error: lastError }, { status: 500 });
      }
      // Column isn't in the deployed schema — drop it and retry.
      delete insertPayload[col];
    }
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? lastError }, { status: 500 });
  }

  if (!card) {
    return NextResponse.json({ error: lastError }, { status: 500 });
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://touchgiftshop.co.ke";
  try {
    const payment = await createPaymentOrder({
      amount,
      merchantReference: `giftcard-${card.id}`,
      description: `TouchGift Gift Card KSh ${amount.toLocaleString()} for ${recipientName}`,
      callbackUrl: `${siteUrl}/payment-success?ref=giftcard-${card.id}`,
      name: effectiveSenderName ?? "Anonymous",
    });

    return NextResponse.json({
      card,
      redirectUrl: payment.redirectUrl,
      orderTrackingId: payment.orderTrackingId,
    });
  } catch (payErr: any) {
    await supabaseAdmin.from("gift_cards").delete().eq("id", card.id);
    return NextResponse.json(
      { error: payErr?.message ?? "Failed to start payment" },
      { status: 500 }
    );
  }
}

// GET /api/gift-cards?code=TG-XXXXXXXX — check live credit balance & redemption history
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");

  if (!code) {
    return NextResponse.json({ error: "code required" }, { status: 400 });
  }

  const normalizedCode = code.trim().toUpperCase();
  const { data: card, error } = await supabaseAdmin
    .from("gift_cards")
    .select("id, code, balance, initial_amount, expires_at, created_at, send_date, recipient_name, sender_name, message, status, style")
    .eq("code", normalizedCode)
    .single();

  if (error || !card) {
    return NextResponse.json({ error: "Gift card not found" }, { status: 404 });
  }

  const { data: redemptions } = await supabaseAdmin
    .from("gift_card_redemptions")
    .select("id, order_id, amount, created_at, reversed_at, reversal_reason")
    .eq("gift_card_id", card.id)
    .order("created_at", { ascending: false })
    .limit(20);

  const isExpired = Boolean(card.expires_at && new Date(card.expires_at) < new Date());
  const numericBalance = Number(card.balance ?? 0);
  const numericInitial = Number(card.initial_amount ?? 0);

  return NextResponse.json({
    card: {
      code: card.code,
      balance: numericBalance,
      initial_amount: numericInitial,
      expires_at: card.expires_at,
      created_at: card.created_at,
      send_date: card.send_date,
      recipient_name: card.recipient_name,
      sender_name: card.sender_name,
      message: card.message,
      status: card.status,
      style: card.style,
      is_anonymous: card.sender_name === null,
      is_expired: isExpired,
      is_usable: card.status === "active" && !isExpired && numericBalance > 0,
      redemptions: (redemptions ?? []).map((r) => ({
        id: r.id,
        order_ref: r.order_id ? `#${String(r.order_id).slice(0, 8)}` : "Order",
        amount: Number(r.amount),
        created_at: r.created_at,
        reversed_at: r.reversed_at,
        reversal_reason: r.reversal_reason,
      })),
    },
  });
}
