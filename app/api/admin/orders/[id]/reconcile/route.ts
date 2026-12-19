import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";
import {
  appendOrderReconciliation,
  getOrderReconciliations,
  type ReconciliationMethod,
} from "@/lib/order-reconciliation";
import { recordAdminAudit } from "@/lib/site-config";

const VALID_STATUSES = new Set([
  "pending_payment",
  "processing",
  "wrapped",
  "dispatched",
  "delivered",
  "failed",
  "cancelled",
  "refunded",
]);

const VALID_METHODS = new Set<ReconciliationMethod>([
  "mpesa_manual",
  "paystack",
  "bank_transfer",
  "wallet",
  "gift_card",
  "cash",
  "other",
]);

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const entries = await getOrderReconciliations(params.id);
  return NextResponse.json({ entries });
}

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const toStatus = typeof body.toStatus === "string" ? body.toStatus.trim() : "";
  const paymentMethod = (
    typeof body.paymentMethod === "string" ? body.paymentMethod.trim() : "mpesa_manual"
  ) as ReconciliationMethod;
  const proofReference =
    typeof body.proofReference === "string" ? body.proofReference.trim() : "";
  const proofUrl =
    typeof body.proofUrl === "string" && body.proofUrl.trim() ? body.proofUrl.trim() : null;
  const note = typeof body.note === "string" ? body.note.trim() : "";
  const amount =
    typeof body.amount === "number" && Number.isFinite(body.amount) && body.amount >= 0
      ? Math.round(body.amount)
      : 0;

  if (!VALID_STATUSES.has(toStatus)) {
    return NextResponse.json({ error: "Invalid target status" }, { status: 400 });
  }
  if (!VALID_METHODS.has(paymentMethod)) {
    return NextResponse.json({ error: "Invalid payment method" }, { status: 400 });
  }
  if (!proofReference || proofReference.length < 2) {
    return NextResponse.json(
      { error: "Proof / Transaction Reference is required for audit compliance." },
      { status: 400 }
    );
  }

  const { data: order, error: fetchErr } = await supabaseAdmin
    .from("orders")
    .select("id, status, mpesa_receipt_number, refund_status")
    .eq("id", params.id)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json({ error: fetchErr.message }, { status: 500 });
  }
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const updateFields: Record<string, unknown> = { status: toStatus };

  if (toStatus === "refunded") {
    updateFields.refund_status = "completed";
    updateFields.refund_message = `Reconciled via ${paymentMethod} · Ref: ${proofReference}${
      amount > 0 ? ` (KES ${amount.toLocaleString()})` : ""
    }`;
    updateFields.refunded_at = new Date().toISOString();
  } else if (
    ["processing", "wrapped", "dispatched", "delivered"].includes(toStatus) &&
    !order.mpesa_receipt_number
  ) {
    updateFields.mpesa_receipt_number = proofReference;
  }

  const { error: updateErr } = await supabaseAdmin
    .from("orders")
    .update(updateFields)
    .eq("id", params.id);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  const { entry, entries } = await appendOrderReconciliation({
    orderId: params.id,
    fromStatus: order.status,
    toStatus,
    paymentMethod,
    amount,
    proofReference,
    proofUrl,
    note: note || `Converted ${order.status} → ${toStatus} with proof`,
  });

  await recordAdminAudit({
    action: "order.reconcile",
    entity_type: "order",
    entity_id: params.id,
    summary: `Reconciled #${params.id.slice(0, 8)}: ${order.status} → ${toStatus} via ${paymentMethod} (Ref: ${proofReference}${amount > 0 ? `, KES ${amount.toLocaleString()}` : ""})`,
  });

  return NextResponse.json({ success: true, entry, entries });
}
