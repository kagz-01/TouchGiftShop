import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/admin-auth";
import { getAllRiderAssignments, deleteOrderRiderAssignments } from "@/lib/fleet";
import { getAllOrderBreakdowns, deleteOrderBreakdowns } from "@/lib/order-breakdown";
import { getTransactionStatus } from "@/lib/payment";
import { processSuccessfulPayment } from "@/lib/payment-settlement";
import { recordAdminAudit } from "@/lib/site-config";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const PAID_ACTIVE_STATUSES = ["processing", "wrapped", "dispatched", "delivered"];
const UNPAID_CLUTTER_STATUSES = ["pending_payment", "failed", "cancelled"];

// GET /api/admin/orders?status=paid_active|unpaid_clutter|all|<single>&limit=50&offset=0
export async function GET(req: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const limit = Number(searchParams.get("limit")) || 50;
  const offset = Number(searchParams.get("offset")) || 0;
  const search = searchParams.get("search") || "";

  let query = supabase
    .from("orders")
    .select(
      "id, status, recipient_name, recipient_phone, sender_name, total_amount, shipping_fee, quantity, is_anonymous, dont_call_recipient, mpesa_receipt_number, pesapal_tracking_id, engraving, customization_image_url, pre_dispatch_photo_url, created_at, recipient_pin_requested, delivery_lat, rider_token, products(name, image_url)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (status === "paid_active") {
    query = query.in("status", PAID_ACTIVE_STATUSES);
  } else if (status === "unpaid_clutter") {
    query = query.in("status", UNPAID_CLUTTER_STATUSES);
  } else if (status && status !== "all") {
    query = query.eq("status", status);
  }

  if (search) {
    query = query.or(
      `recipient_name.ilike.%${search}%,recipient_phone.ilike.%${search}%,id.ilike.%${search}%`
    );
  }

  const [ordersRes, unpaidCountRes, paidCountRes, assignments, breakdowns] = await Promise.all([
    query,
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("status", UNPAID_CLUTTER_STATUSES),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("status", PAID_ACTIVE_STATUSES),
    getAllRiderAssignments(),
    getAllOrderBreakdowns(),
  ]);

  if (ordersRes.error) {
    return NextResponse.json({ error: ordersRes.error.message }, { status: 500 });
  }

  const orders = (ordersRes.data ?? []).map((o) => ({
    ...o,
    rider_assignment: assignments[o.id] ?? null,
    price_breakdown: breakdowns[o.id] ?? null,
  }));

  return NextResponse.json({
    orders,
    total: ordersRes.count ?? 0,
    unpaidCount: unpaidCountRes.count ?? 0,
    paidCount: paidCountRes.count ?? 0,
  });
}

// DELETE /api/admin/orders — Sync Paystack & delete confirmed unpaid/abandoned/failed clutter orders.
export async function DELETE() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: candidates, error: fetchErr } = await supabase
    .from("orders")
    .select("id, status, pesapal_tracking_id")
    .in("status", UNPAID_CLUTTER_STATUSES);

  if (fetchErr) {
    return NextResponse.json({ error: fetchErr.message }, { status: 500 });
  }

  const list = candidates ?? [];
  if (list.length === 0) {
    return NextResponse.json({ deleted: 0, recoveredPaid: 0 });
  }

  const toDeleteIds: string[] = [];
  let recoveredPaid = 0;

  for (const row of list) {
    if (row.status === "pending_payment") {
      const ref = row.pesapal_tracking_id || row.id;
      try {
        const tx = await getTransactionStatus(ref);
        if (tx.status === "completed") {
          await processSuccessfulPayment({
            merchantReference: ref,
            receiptNumber: tx.receiptNumber,
            amount: tx.amount,
          });
          recoveredPaid += 1;
          continue;
        }
      } catch {
        // Proceed to mark safe for deletion if never completed on Paystack
      }
    }
    toDeleteIds.push(row.id);
  }

  if (toDeleteIds.length > 0) {
    await supabase.from("gift_card_redemptions").delete().in("order_id", toDeleteIds);
    await supabase.from("point_transactions").update({ order_id: null }).in("order_id", toDeleteIds);
    const { error: delErr } = await supabase
      .from("orders")
      .delete()
      .in("id", toDeleteIds);

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }
    await deleteOrderRiderAssignments(toDeleteIds);
    await deleteOrderBreakdowns(toDeleteIds);
  }

  await recordAdminAudit({
    action: "orders.clean_unpaid",
    entity_type: "order",
    summary: `Cleared ${toDeleteIds.length} unpaid/abandoned orders${
      recoveredPaid > 0 ? ` (${recoveredPaid} synced as paid on Paystack)` : ""
    }`,
  });

  return NextResponse.json({
    deleted: toDeleteIds.length,
    recoveredPaid,
  });
}
