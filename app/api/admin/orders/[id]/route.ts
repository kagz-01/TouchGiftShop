import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/admin-auth";
import { reverseGiftCardRedemption } from "@/lib/gift-cards";
import { getTransactionStatus, refundPayment } from "@/lib/payment";
import { processSuccessfulPayment } from "@/lib/payment-settlement";
import { getOrderRiderAssignment, deleteOrderRiderAssignments } from "@/lib/fleet";
import { getOrderBreakdown, deleteOrderBreakdowns } from "@/lib/order-breakdown";
import { recordAdminAudit } from "@/lib/site-config";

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
  status: string,
  customAmount?: number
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
    .select(
      "total_amount, shipping_fee, tier_discount, points_discount, gift_card_discount, pesapal_tracking_id, refund_status"
    )
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return { state: "skipped", message: "Order not found" };

  if (order.refund_status === "completed" && !(customAmount && customAmount > 0)) {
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

  const breakdown = await getOrderBreakdown(orderId);
  const computedFallback = Math.max(
    0,
    Math.round(
      Number(order.total_amount ?? 0) +
        Number(order.shipping_fee ?? 0) -
        Number(order.tier_discount ?? 0) -
        Number(order.points_discount ?? 0) -
        Number(order.gift_card_discount ?? 0)
    )
  );
  const fullPaidAmount =
    breakdown?.paidTotal != null && Number(breakdown.paidTotal) > 0
      ? Math.round(Number(breakdown.paidTotal))
      : computedFallback;

  const amount =
    customAmount && customAmount > 0 ? Math.round(customAmount) : fullPaidAmount;

  if (!(amount > 0)) {
    return record("not_supported", "Order paid total is zero; nothing to refund.");
  }

  try {
    const result = await refundPayment(
      order.pesapal_tracking_id,
      amount,
      "touchgift-admin",
      `Order ${orderId.slice(0, 8)} ${status}`
    );

    if (result.success) {
      console.log(`[admin] Paystack refund submitted for order ${orderId}: KES ${amount}`);
      await recordAdminAudit({
        action: "order.refund",
        entity_type: "order",
        entity_id: orderId,
        summary: `Paystack refund of KES ${amount.toLocaleString()} submitted for order #${orderId.slice(0, 8)} (${status})`,
      });
      return await record("completed", `${result.message} (KES ${amount.toLocaleString()})`);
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

  const [rider_assignment, price_breakdown] = await Promise.all([
    getOrderRiderAssignment(params.id),
    getOrderBreakdown(params.id),
  ]);

  return NextResponse.json({
    order: {
      ...order,
      rider_assignment,
      price_breakdown,
    },
  });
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
  const issueRefund =
    typeof body.issueRefund === "boolean" ? body.issueRefund : undefined;
  const refundAmount =
    typeof body.refundAmount === "number" && Number.isFinite(body.refundAmount) && body.refundAmount > 0
      ? body.refundAmount
      : undefined;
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

    // Never auto-refund Paystack when marking an order as "failed" or when it was never paid.
    // "cancelled" only triggers a Paystack refund if explicitly requested (issueRefund: true).
    // "refunded" triggers a Paystack refund unless explicitly skipped (issueRefund: false).
    const wasPaid = previous.status !== "pending_payment";
    const shouldTriggerPaystackRefund =
      wasPaid &&
      ((status === "refunded" && issueRefund !== false) ||
        (status === "cancelled" && issueRefund === true));

    if (status === "failed") {
      payment = {
        state: "skipped",
        message: "Marked as failed without moving Paystack funds. Use 'Issue Refund' if you need to return money.",
      };
    } else if (!wasPaid && (status === "refunded" || (status === "cancelled" && issueRefund === true))) {
      payment = {
        state: "skipped",
        message: "Order was unpaid (pending_payment); no Paystack refund needed.",
      };
    } else if (status === "cancelled" && issueRefund !== true) {
      payment = {
        state: "skipped",
        message: "Order cancelled without Paystack refund (no money moved).",
      };
    } else if (shouldTriggerPaystackRefund) {
      payment = await refundOrderPayment(params.id, status, refundAmount);
    }
  }

  return NextResponse.json({ success: true, giftCardRestored: restored, payment });
}

// DELETE /api/admin/orders/[id]?force=true — Delete an abandoned/unpaid/test order safely
export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const force = new URL(req.url).searchParams.get("force") === "true";

  const { data: order, error: fetchErr } = await supabase
    .from("orders")
    .select("id, status, recipient_name, total_amount, pesapal_tracking_id")
    .eq("id", params.id)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json({ error: fetchErr.message }, { status: 500 });
  }
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  // Guard: do not silently wipe a paid order without explicit force confirmation
  const isPaidStage = ["processing", "wrapped", "dispatched", "delivered"].includes(order.status);
  if (isPaidStage && !force) {
    return NextResponse.json(
      {
        error:
          "This order is already paid/active. Confirm permanent deletion if you are sure you want to remove it.",
        requiresForce: true,
      },
      { status: 409 }
    );
  }

  // If still marked pending_payment, verify Paystack before deleting so real late payments aren't lost
  if (order.status === "pending_payment" && !force) {
    const trackingRef = order.pesapal_tracking_id || order.id;
    try {
      const tx = await getTransactionStatus(trackingRef);
      if (tx.status === "completed") {
        await processSuccessfulPayment({
          merchantReference: trackingRef,
          receiptNumber: tx.receiptNumber,
          amount: tx.amount,
        });
        return NextResponse.json(
          {
            error:
              "Wait — Paystack actually confirmed this payment! Order was unlocked to Paid · Processing instead of deleted.",
            recovered: true,
          },
          { status: 409 }
        );
      }
    } catch {
      // Non-blocking if reference never existed on Paystack
    }
  }

  await supabase.from("gift_card_redemptions").delete().eq("order_id", params.id);
  await supabase.from("point_transactions").update({ order_id: null }).eq("order_id", params.id);

  const { error: delErr } = await supabase.from("orders").delete().eq("id", params.id);
  if (delErr) {
    return NextResponse.json({ error: delErr.message }, { status: 500 });
  }

  await deleteOrderRiderAssignments([params.id]);
  await deleteOrderBreakdowns([params.id]);

  await recordAdminAudit({
    action: "order.delete",
    entity_type: "order",
    entity_id: params.id,
    summary: `Deleted order #${params.id.slice(0, 8)} (${order.recipient_name}, KES ${order.total_amount}, status: ${order.status})`,
  });

  return NextResponse.json({ success: true });
}
