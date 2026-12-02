import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";
import {
  getPaystackBalanceAndSettlements,
  getTransactionStatus,
} from "@/lib/payment";
import { processSuccessfulPayment, processFailedPayment } from "@/lib/payment-settlement";
import { recordAdminAudit } from "@/lib/site-config";

/**
 * GET /api/admin/settlements
 * Live Paystack merchant balance + Paystack-to-Bank settlement batches + reconciliation summary.
 */
export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [paystack, ordersSummaryRes] = await Promise.all([
    getPaystackBalanceAndSettlements(),
    supabaseAdmin
      .from("orders")
      .select("id, status, total_amount, shipping_fee, pesapal_tracking_id, mpesa_receipt_number, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const rows = ordersSummaryRes.data ?? [];
  const pendingOrders = rows.filter((r) => r.status === "pending_payment");
  const paidOrders = rows.filter((r) =>
    ["processing", "wrapped", "dispatched", "delivered"].includes(r.status)
  );

  return NextResponse.json({
    paystack,
    ordersSummary: {
      pendingPaymentCount: pendingOrders.length,
      pendingPaymentAmount: pendingOrders.reduce((s, r) => s + Number(r.total_amount || 0), 0),
      confirmedOrdersCount: paidOrders.length,
      confirmedOrdersAmount: paidOrders.reduce((s, r) => s + Number(r.total_amount || 0), 0),
      missingReceiptCount: paidOrders.filter((r) => !r.mpesa_receipt_number).length,
    },
  });
}

/**
 * POST /api/admin/settlements
 * Live Paystack check for an individual order; settles idempotently if Paystack confirms `success`.
 */
export async function POST(req: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
  if (!orderId) {
    return NextResponse.json({ error: "orderId required" }, { status: 400 });
  }

  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select("id, status, total_amount, pesapal_tracking_id, mpesa_receipt_number")
    .eq("id", orderId)
    .maybeSingle();

  if (error || !order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const trackingRef = order.pesapal_tracking_id || order.id;

  try {
    const tx = await getTransactionStatus(trackingRef);

    if (tx.status === "completed") {
      await processSuccessfulPayment({
        merchantReference: trackingRef,
        receiptNumber: tx.receiptNumber,
        amount: tx.amount,
      });

      await recordAdminAudit({
        action: "verify_payment",
        entity_type: "order",
        entity_id: orderId,
        summary: `Verified Paystack payment for #${orderId.slice(0, 8)} (Ref ${trackingRef}, Receipt ${tx.receiptNumber || "n/a"}, KES ${tx.amount ?? order.total_amount})`,
      });
    } else if (tx.status === "failed" && order.status === "pending_payment") {
      await processFailedPayment(trackingRef);
    }

    const { data: refreshed } = await supabaseAdmin
      .from("orders")
      .select("status, mpesa_receipt_number, pesapal_tracking_id")
      .eq("id", orderId)
      .maybeSingle();

    return NextResponse.json({
      ok: true,
      transaction: tx,
      orderStatus: refreshed?.status ?? order.status,
      receiptNumber: refreshed?.mpesa_receipt_number ?? tx.receiptNumber ?? null,
      trackingReference: refreshed?.pesapal_tracking_id ?? trackingRef,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to verify with Paystack" },
      { status: 502 }
    );
  }
}
