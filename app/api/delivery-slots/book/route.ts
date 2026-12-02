import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase";

// POST /api/delivery-slots/book — book a delivery slot for signed-in OR guest orders
export async function POST(req: Request) {
  const supabase = createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { slotId, deliveryDate, orderId } = await req.json();

  if (!slotId || !deliveryDate || !orderId) {
    return NextResponse.json(
      { error: "slotId, deliveryDate, and orderId are required" },
      { status: 400 }
    );
  }

  // Verify target order actually exists (allows both guest and signed-in orders)
  const { data: orderRow } = await supabaseAdmin
    .from("orders")
    .select("id, user_id")
    .eq("id", orderId)
    .maybeSingle();

  if (!orderRow) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  // Check slot exists and is active
  const { data: slot } = await supabaseAdmin
    .from("delivery_slots")
    .select("id, max_orders_per_day, slot_name")
    .eq("id", slotId)
    .eq("is_active", true)
    .single();

  if (!slot) {
    return NextResponse.json({ error: "Delivery slot not found or inactive" }, { status: 404 });
  }

  // Check availability
  const { count } = await supabaseAdmin
    .from("delivery_slot_bookings")
    .select("id", { count: "exact", head: true })
    .eq("slot_id", slotId)
    .eq("delivery_date", deliveryDate);

  if (count !== null && count >= slot.max_orders_per_day) {
    return NextResponse.json(
      { error: `Slot "${slot.slot_name}" is full for ${deliveryDate}` },
      { status: 409 }
    );
  }

  // Create booking
  const { data: booking, error } = await supabaseAdmin
    .from("delivery_slot_bookings")
    .insert({
      slot_id: slotId,
      order_id: orderId,
      delivery_date: deliveryDate,
      user_id: user?.id ?? orderRow.user_id ?? null,
    })
    .select()
    .single();

  if (error) {
    // Still save delivery_time_window directly on order even if bookings table omits null user_id
    await supabaseAdmin
      .from("orders")
      .update({ delivery_time_window: `${slot.slot_name} (${deliveryDate})` })
      .eq("id", orderId);

    return NextResponse.json({
      booking: null,
      slotName: slot.slot_name,
      warning: error.message,
    });
  }

  // Update the order with the delivery time window
  await supabaseAdmin
    .from("orders")
    .update({ delivery_time_window: `${slot.slot_name} (${deliveryDate})` })
    .eq("id", orderId);

  return NextResponse.json({ booking, slotName: slot.slot_name });
}
