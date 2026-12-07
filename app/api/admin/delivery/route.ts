import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";
import { recordAdminAudit } from "@/lib/site-config";
import { getAllRiderAssignments, getFleetRiders } from "@/lib/fleet";

const SlotCreateSchema = z.object({
  slot_name: z.string().min(1).max(100),
  slot_key: z.string().min(1).max(50).optional(),
  description: z.string().max(300).optional().nullable(),
  start_hour: z.number().int().min(0).max(23),
  end_hour: z.number().int().min(1).max(24),
  extra_fee: z.number().min(0).max(50000).optional(),
  max_orders_per_day: z.number().int().min(1).max(1000).optional(),
  is_active: z.boolean().optional(),
});

const SlotPatchSchema = z.object({
  id: z.string().uuid(),
  slot_name: z.string().min(1).max(100).optional(),
  description: z.string().max(300).optional().nullable(),
  start_hour: z.number().int().min(0).max(23).optional(),
  end_hour: z.number().int().min(1).max(24).optional(),
  extra_fee: z.number().min(0).max(50000).optional(),
  max_orders_per_day: z.number().int().min(1).max(1000).optional(),
  is_active: z.boolean().optional(),
});

async function guard() {
  const auth = await verifyAdmin();
  if (auth.ok) return null;
  return NextResponse.json(
    { error: auth.reason === "unavailable" ? "Session check unavailable" : "Unauthorized" },
    { status: auth.reason === "unavailable" ? 503 : 401 }
  );
}

export async function GET() {
  const denied = await guard();
  if (denied) return denied;

  const [slotsRes, dispatchedRes, pinPendingRes, assignments, riders] = await Promise.all([
    supabaseAdmin
      .from("delivery_slots")
      .select("id, slot_name, slot_key, description, start_hour, end_hour, extra_fee, is_active, max_orders_per_day, created_at")
      .order("start_hour", { ascending: true }),
    supabaseAdmin
      .from("orders")
      .select("id, recipient_name, recipient_phone, total_amount, rider_token, delivery_lat, delivery_lng, created_at, products(name)")
      .eq("status", "dispatched")
      .order("created_at", { ascending: false })
      .limit(30),
    supabaseAdmin
      .from("orders")
      .select("id, status, recipient_name, recipient_phone, total_amount, created_at, products(name)")
      .eq("recipient_pin_requested", true)
      .is("delivery_lat", null)
      .in("status", ["processing", "wrapped", "dispatched"])
      .order("created_at", { ascending: false })
      .limit(30),
    getAllRiderAssignments(),
    getFleetRiders(),
  ]);

  const dispatched = (dispatchedRes.data ?? []).map((o) => ({
    ...o,
    rider_assignment: assignments[o.id] ?? null,
  }));

  return NextResponse.json({
    slots: slotsRes.data ?? [],
    dispatched,
    pendingPins: pinPendingRes.data ?? [],
    riders,
  });
}

export async function POST(req: Request) {
  const denied = await guard();
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = SlotCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const slotKey = (parsed.data.slot_key || parsed.data.slot_name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);

  const { data, error } = await supabaseAdmin
    .from("delivery_slots")
    .insert({
      slot_name: parsed.data.slot_name.trim(),
      slot_key: slotKey || `slot-${Date.now()}`,
      description: parsed.data.description || null,
      start_hour: parsed.data.start_hour,
      end_hour: parsed.data.end_hour,
      extra_fee: parsed.data.extra_fee ?? 0,
      max_orders_per_day: parsed.data.max_orders_per_day ?? 20,
      is_active: parsed.data.is_active ?? true,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await recordAdminAudit({
    action: "delivery_slot.create",
    entity_type: "delivery_slots",
    entity_id: data.id,
    summary: `Created delivery slot "${data.slot_name}"`,
  });

  return NextResponse.json({ slot: data }, { status: 201 });
}

export async function PATCH(req: Request) {
  const denied = await guard();
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = SlotPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { id, ...updates } = parsed.data;
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No updates provided" }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from("delivery_slots")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await recordAdminAudit({
    action: "delivery_slot.update",
    entity_type: "delivery_slots",
    entity_id: id,
    summary: `Updated delivery slot "${data.slot_name}"`,
  });

  return NextResponse.json({ slot: data });
}

export async function DELETE(req: Request) {
  const denied = await guard();
  if (denied) return denied;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Slot ID required" }, { status: 400 });

  const { error } = await supabaseAdmin.from("delivery_slots").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await recordAdminAudit({
    action: "delivery_slot.delete",
    entity_type: "delivery_slots",
    entity_id: id,
    summary: `Deleted delivery slot ${id}`,
  });

  return NextResponse.json({ success: true });
}
