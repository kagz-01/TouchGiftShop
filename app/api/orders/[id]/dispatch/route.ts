import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import { requireAdmin } from "@/lib/admin-auth";
import { getTransactionStatus } from "@/lib/payment";
import { processSuccessfulPayment } from "@/lib/payment-settlement";
import { saveOrderRiderAssignment, upsertFleetRider } from "@/lib/fleet";
import { recordAdminAudit } from "@/lib/site-config";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// POST /api/orders/[id]/dispatch — assign rider, generate rider_token, set status to dispatched
export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const riderName = typeof body?.riderName === "string" ? body.riderName.trim() : "";
  const riderPhone = typeof body?.riderPhone === "string" ? body.riderPhone.trim() : "";
  const riderVehicle = typeof body?.riderVehicle === "string" ? body.riderVehicle.trim() : "";
  const saveRider = body?.saveRider !== false;

  // Check order exists and is in a dispatchable state
  const { data: order, error: fetchError } = await supabase
    .from("orders")
    .select("id, status, rider_token, pesapal_tracking_id, recipient_name")
    .eq("id", params.id)
    .single();

  if (fetchError || !order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (order.status === "delivered") {
    return NextResponse.json({ error: "Order already delivered" }, { status: 400 });
  }

  if (order.status === "failed" || order.status === "cancelled" || order.status === "refunded") {
    return NextResponse.json(
      { error: `Cannot dispatch a ${order.status} order.` },
      { status: 409 }
    );
  }

  if (order.status === "pending_payment") {
    const trackingRef = order.pesapal_tracking_id || params.id;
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
        { error: "Payment Lock: Cannot dispatch an unpaid order. Verify Paystack payment first." },
        { status: 409 }
      );
    }
  }

  // Generate rider token (or reuse existing)
  const riderToken = order.rider_token || `rider_${crypto.randomBytes(24).toString("hex")}`;

  // Update order: set status to dispatched + assign rider token
  const { error: updateError } = await supabase
    .from("orders")
    .update({
      status: "dispatched",
      rider_token: riderToken,
    })
    .eq("id", params.id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  let assignment = null;
  if (riderName || riderPhone) {
    assignment = {
      orderId: params.id,
      riderName: riderName || "Dispatch Rider",
      riderPhone,
      riderVehicle: riderVehicle || undefined,
      assignedAt: new Date().toISOString(),
    };
    await saveOrderRiderAssignment(assignment).catch((err) =>
      console.error("[dispatch] Failed saving rider assignment:", err)
    );

    if (saveRider && riderName && riderPhone) {
      await upsertFleetRider({
        name: riderName,
        phone: riderPhone,
        vehicle: riderVehicle || undefined,
      }).catch(() => {});
    }
  }

  await recordAdminAudit({
    action: "order.dispatch",
    entity_type: "order",
    entity_id: params.id,
    summary: `Dispatched #${params.id.slice(0, 8)} (${order.recipient_name})${
      riderName ? ` with rider ${riderName}` : ""
    }`,
  });

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://touchgiftshop.co.ke";
  const riderUrl = `${siteUrl}/rider?orderId=${params.id}&token=${riderToken}`;

  return NextResponse.json({
    success: true,
    riderToken,
    riderUrl,
    orderId: params.id,
    riderAssignment: assignment,
  });
}
