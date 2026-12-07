import { NextResponse } from "next/server";
import { createPaymentOrder } from "@/lib/payment";
import { supabaseAdmin } from "@/lib/supabase";
import { getAllOrderBreakdowns } from "@/lib/order-breakdown";

/**
 * Stores the payment tracking/reference id against the order it pays for.
 * Recorded here rather than only in the webhook, which can be delayed.
 */
async function rememberTrackingId(merchantReference: string, trackingId: string) {
  try {
    const ids = merchantReference.startsWith("multi-")
      ? merchantReference
          .replace("multi-", "")
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean)
      : [merchantReference];

    await supabaseAdmin
      .from("orders")
      .update({ pesapal_tracking_id: trackingId })
      .in("id", ids);
  } catch (e) {
    console.error("Failed to store payment tracking id:", e);
  }
}

/**
 * Verifies authoritative floor total from database records for order checkouts
 * so a tampered client payload cannot initialize an underpriced Paystack session.
 */
async function resolveAuthoritativeAmount(
  merchantReference: string,
  clientAmount: number,
  walletPhone?: string,
  walletDiscountRequested?: number
): Promise<number> {
  const isSpecialRef =
    merchantReference.startsWith("giftcard-") ||
    merchantReference.startsWith("pool-") ||
    merchantReference.startsWith("corp-");

  if (isSpecialRef) {
    return Number(clientAmount);
  }

  const orderIds = merchantReference.startsWith("multi-")
    ? merchantReference
        .replace("multi-", "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    : [merchantReference];

  const [{ data: rows }, breakdowns] = await Promise.all([
    supabaseAdmin
      .from("orders")
      .select("id, total_amount, shipping_fee, points_discount, gift_card_discount, tier_discount")
      .in("id", orderIds),
    getAllOrderBreakdowns(),
  ]);

  if (!rows || rows.length === 0) {
    throw new Error("Order record not found for payment initialization.");
  }

  const itemsSum = rows.reduce((sum, r) => sum + Number(r.total_amount || 0), 0);
  const discountsSum = rows.reduce(
    (sum, r) =>
      sum +
      Number(r.points_discount || 0) +
      Number(r.gift_card_discount || 0) +
      Number(r.tier_discount || 0),
    0
  );
  const shippingFee = rows.reduce(
    (max, r) => Math.max(max, Number(r.shipping_fee || 0)),
    0
  );
  const wrappingSum = rows.reduce(
    (max, r) => Math.max(max, Number(breakdowns[r.id]?.wrappingCost || 0)),
    0
  );

  let verifiedWallet = 0;
  if (walletPhone && walletDiscountRequested && walletDiscountRequested > 0) {
    const { data: w } = await supabaseAdmin
      .from("user_wallets")
      .select("balance")
      .eq("phone", walletPhone)
      .maybeSingle();
    if (w) {
      verifiedWallet = Math.min(Number(w.balance || 0), Number(walletDiscountRequested));
    }
  }

  const dbFloorTotal = Math.max(
    1,
    itemsSum + shippingFee + wrappingSum - discountsSum - verifiedWallet
  );
  return Math.max(Number(clientAmount), dbFloorTotal);
}

// POST /api/payment/create-order — creates a Paystack checkout session.
export async function POST(req: Request) {
  const {
    amount,
    merchantReference,
    description,
    phoneNumber,
    email,
    callbackUrl,
    name,
    preferredChannel,
    walletPhone,
    walletDiscount,
  } = await req.json();

  if (!amount || !merchantReference) {
    return NextResponse.json(
      { error: "amount and merchantReference required" },
      { status: 400 }
    );
  }

  const isPreview = process.env.VERCEL_ENV === "preview";
  const reqOrigin = req.headers.get("origin");
  const previewBase =
    reqOrigin ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null);
  const siteUrl =
    (isPreview && previewBase) ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://touchgiftshop.co.ke";
  const finalCallbackUrl = callbackUrl || `${siteUrl}/payment-success?ref=${merchantReference}`;

  try {
    const authoritativeAmount = await resolveAuthoritativeAmount(
      merchantReference,
      Number(amount),
      typeof walletPhone === "string" ? walletPhone : undefined,
      typeof walletDiscount === "number" ? walletDiscount : undefined
    );

    const result = await createPaymentOrder({
      amount: authoritativeAmount,
      merchantReference,
      description: description || "TouchGift payment",
      callbackUrl: finalCallbackUrl,
      phoneNumber,
      email,
      name,
      preferredChannel,
    });

    await rememberTrackingId(merchantReference, result.orderTrackingId);

    return NextResponse.json({
      ...result,
      authoritativeAmount,
    });
  } catch (err) {
    console.error("Paystack create-order error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Payment init failed" },
      { status: 502 }
    );
  }
}
