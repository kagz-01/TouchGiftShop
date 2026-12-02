import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/admin-auth";
import { reverseGiftCardRedemption } from "@/lib/gift-cards";
import { getTransactionStatus, refundPayment } from "@/lib/payment";
import { processSuccessfulPayment } from "@/lib/payment-settlement";

type PaymentOutcome =
  | { state: "completed"; message: string }
  | { state: "failed" | "not_supported" | "skipped"; message: string };

/**
 * Returns the money to the customer through Paystack.
 *
 * Paystack allows refunding payments — so a basket paid as one `multi-`
 * payment can be reversed.
 *
 * The gift card credit is deliberately independent of this: cancelling an order
 * should return the card balance whether or not the money move succeeded, and a
 * failed refund is reported to the admin rather than silently swallowed.
 */
async function refundOrderPayment(
  orderId: string,
  status: string
): Promise<PaymentOutcome> {
  const record = async (
    state: PaymentOutcome["state"],
    message: string
  ): Promise<PaymentOutcome> => {
    await supabase
      .from("orders")
      .update({
        refund_status: state,
        refund_message: message.slice(0, 300),
        ...(state === "completed" ? { refunded_at: new Date().toISOString() } : {}),
      })
      .eq("id", orderId);
    return { state, message };
  };

  const { data: order } = await supabase
    .from("orders")
    .select("total_amount, pesapal_tracking_id, refund_status")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return { state: "skipped", message: "Order not found" };

  if (order.refund_status === "completed") {
    return { state: "skipped", message: "Already refunded" };
  }

  if (!order.pesapal_tracking_id) {
    return record(
      "not_supported",
      "No payment tracking id on this order, so it cannot be refunded automatically. Reconcile manually."
    );
  }

  // One payment can cover a whole basket.
  const { data: sharing } = await supabase
    .from("orders")
    .select("id")
    .eq("pesapal_tracking_id", order.pesapal_tracking_id)
    .neq("id", orderId);
  if (sharing && sharing.length > 0) {
    return record(
      "not_supported",
      `This order shares one payment with ${sharing.length} other ` +
        `order${sharing.length === 1 ? "" : "s"}. Reverse the whole basket rather than this order alone.`
    );
  }

  const amount = Number(order.total_amount);
  if (!(amount > 0)) {
    return record("not_supported", "Order total is zero; nothing to refund.");
  }

  try {
    const result = await refundPayment(
      order.pesapal_tracking_id,
      amount,
      "touchgift-admin",
      `Order ${orderId.slice(0, 8)} ${status}`
    );

    if (result.success) {
      console.log(`[admin] Paystack refund submitted for order ${orderId}: ${amount}`);
      return await record("completed", result.message);
    }

    console.error(`[admin] Paystack refund rejected for order ${orderId}: ${result.message}`);
    return await record("failed", result.message);
  } catch (e: any) {
    console.error(`[admin] Paystack refund error for order ${orderId}:`, e);
    return await record("failed", e?.message ?? "Refund request failed");
  }
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// GET /api/admin/orders/[id] — fetch single order
export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: order, error } = await supabase
    .from("orders")
    .select("*, products(name, image_url)")
    .eq("id", params.id)
    .single();

  if (error || !order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  return NextResponse.json({ order });
}

// PATCH /api/admin/orders/[id] — update order status or pre-dispatch photo
export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const status = typeof body.status === "string" ? body.status : undefined;
  const preDispatchPhotoUrl =
    typeof body.pre_dispatch_photo_url === "string"
      ? body.pre_dispatch_photo_url.trim()
      : body.pre_dispatch_photo_url === null
      ? null
      : undefined;

  const validStatuses = [
    "pending_payment",
    "processing",
    "wrapped",
    "dispatched",
    "delivered",
    "failed",
    "cancelled",
    "refunded",
  ];

  if (status && !validStatuses.includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }
  if (!status && preDispatchPhotoUrl === undefined) {
    return NextResponse.json({ error: "No updates supplied" }, { status: 400 });
  }

  const { data: previous, error: previousError } = await supabase
    .from("orders")
    .select("status, gift_card_code, corporate_order_id, pesapal_tracking_id")
    .eq("id", params.id)
    .maybeSingle();

  if (previousError) {
    return NextResponse.json({ error: previousError.message }, { status: 500 });
  }
  if (!previous) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  // Strict Fulfillment Lock: never process/wrap/dispatch an order while status is pending_payment
  // unless Paystack confirms `charge.success` live right now.
  const fulfillmentStatuses = new Set(["processing", "wrapped", "dispatched", "delivered"]);
  if (status && fulfillmentStatuses.has(status) && previous.status === "pending_payment") {
    const trackingRef = previous.pesapal_tracking_id || params.id;
    let verified = false;
    try {
      const tx = await getTransactionStatus(trackingRef);
      if (tx.status === "completed") {
        await processSuccessfulPayment({
          merchantReference: trackingRef,
          receiptNumber: tx.receiptNumber,
          amount: tx.amount,
        });
        verified = true;
      }
    } catch {
      verified = false;
    }

    if (!verified) {
      return NextResponse.json(
        {
          error:
            "Payment Lock: Paystack has not confirmed payment for this order yet. Click 'Verify Live with Paystack' first before processing.",
        },
        { status: 409 }
      );
    }
  }

  const updateFields: Record<string, unknown> = {};
  if (status) updateFields.status = status;
  if (preDispatchPhotoUrl !== undefined) {
    updateFields.pre_dispatch_photo_url = preDispatchPhotoUrl || null;
  }

  const { error } = await supabase
    .from("orders")
    .update(updateFields)
    .eq("id", params.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  /* A corporate order's parent has to follow its fulfilment rows, and dispatch
     is where the invoice is raised. Ops sometimes dispatch from the normal
     admin screen rather than the corporate one, and without this the parent
     sits at "wrapped" while every hamper is on a van. */
  if (status && previous?.corporate_order_id) {
    const { syncParentFromChildren } = await import("@/lib/invoice-automation");
    void syncParentFromChildren(previous.corporate_order_id).catch((e) =>
      console.error("[admin] corporate parent sync failed:", e)
    );
  }

  // An order that reverses must give back any gift card value it consumed,
  // otherwise the customer loses the balance for goods they never received.
  const isReversal =
    status === "refunded" || status === "cancelled" || status === "failed";
  let restored = 0;
  let payment: PaymentOutcome | undefined;

  if (isReversal && status) {
    const result = await reverseGiftCardRedemption(params.id, `order ${status}`);
    restored = result.restored;

    if (result.restored > 0) {
      console.log(
        `[admin] order ${params.id} -> ${status}: restored ${result.restored} to ` +
          `gift card ${previous.gift_card_code ?? "unknown"} (balance ${result.balance})`
      );
    } else {
      console.log(
        `[admin] order ${params.id} -> ${status}: no gift card to restore (${result.reason})`
      );
    }

    payment = await refundOrderPayment(params.id, status);
  }

  return NextResponse.json({ success: true, giftCardRestored: restored, payment });
}
