import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const DeliverSchema = z.object({
  token: z.string().min(1),
});

/**
 * POST /api/tracking/[orderId]/deliver
 * Allows the assigned rider (verified by `rider_token`) to mark a dispatched gift delivered.
 * Never permits closing an unpaid (`pending_payment`) order.
 */
export async function POST(
  req: Request,
  { params }: { params: { orderId: string } }
) {
  const body = await req.json().catch(() => ({}));
  const parsed = DeliverSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Rider token required" }, { status: 400 });
  }

  const { data: order, error: fetchError } = await supabase
    .from("orders")
    .select("id, status, rider_token, corporate_order_id")
    .eq("id", params.orderId)
    .maybeSingle();

  if (fetchError || !order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const isMaster =
    parsed.data.token === process.env.RIDER_API_KEY ||
    parsed.data.token === process.env.ADMIN_API_KEY;

  if (!isMaster && order.rider_token !== parsed.data.token) {
    return NextResponse.json({ error: "Unauthorized rider token" }, { status: 401 });
  }

  if (order.status === "delivered") {
    return NextResponse.json({ success: true, status: "delivered" });
  }

  if (!["processing", "wrapped", "dispatched"].includes(order.status)) {
    return NextResponse.json(
      { error: `Cannot mark order delivered while status is "${order.status}".` },
      { status: 409 }
    );
  }

  const { error: updateErr } = await supabase
    .from("orders")
    .update({ status: "delivered" })
    .eq("id", params.orderId);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  if (order.corporate_order_id) {
    const { syncParentFromChildren } = await import("@/lib/invoice-automation");
    void syncParentFromChildren(order.corporate_order_id).catch(() => {});
  }

  return NextResponse.json({ success: true, status: "delivered" });
}
