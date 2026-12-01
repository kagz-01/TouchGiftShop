import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { verifyAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";
import { recordAdminAudit } from "@/lib/site-config";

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

  const [cardsRes, poolsRes, accountsRes, inquiriesRes] = await Promise.all([
    supabaseAdmin
      .from("gift_cards")
      .select("id, code, initial_amount, balance, sender_name, recipient_name, recipient_phone, recipient_email, is_redeemed, status, created_at")
      .order("created_at", { ascending: false })
      .limit(40),
    supabaseAdmin
      .from("corporate_gift_pools")
      .select("id, slug, title, status, recipient_name, occasion, target_amount, current_balance, deadline, created_at")
      .order("created_at", { ascending: false })
      .limit(40),
    supabaseAdmin
      .from("corporate_accounts")
      .select("id, company_name, company_email, company_phone, industry, employee_count, credit_limit, credit_used, default_payment_terms, is_verified, created_at")
      .order("created_at", { ascending: false })
      .limit(40),
    supabaseAdmin
      .from("corporate_inquiries")
      .select("id, ref_code, company_name, contact_name, contact_phone, contact_email, gift_description, budget, delivery_date, recipient_count, status, created_at")
      .order("created_at", { ascending: false })
      .limit(40),
  ]);

  return NextResponse.json({
    giftCards: cardsRes.data ?? [],
    pools: poolsRes.data ?? [],
    corporateAccounts: accountsRes.data ?? [],
    inquiries: inquiriesRes.data ?? [],
  });
}

const CreateGiftCardSchema = z.object({
  action: z.literal("create_gift_card"),
  amount: z.number().positive().max(500000),
  recipient_name: z.string().max(100).optional(),
  recipient_phone: z.string().max(20).optional(),
  recipient_email: z.string().max(200).optional(),
  message: z.string().max(500).optional(),
});

const PatchProgramSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_gift_card"),
    id: z.string().uuid(),
    status: z.enum(["active", "disabled"]),
  }),
  z.object({
    action: z.literal("pool_status"),
    id: z.string().uuid(),
    status: z.enum(["active", "completed", "cancelled"]),
  }),
  z.object({
    action: z.literal("verify_corporate"),
    id: z.string().uuid(),
    is_verified: z.boolean(),
    credit_limit: z.number().min(0).max(50000000).optional(),
  }),
  z.object({
    action: z.literal("inquiry_status"),
    id: z.string().uuid(),
    status: z.enum(["new", "in_progress", "quoted", "confirmed", "completed", "cancelled"]),
  }),
]);

export async function POST(req: Request) {
  const denied = await guard();
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = CreateGiftCardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const code = `TG-${crypto.randomBytes(3).toString("hex").toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
  const { data, error } = await supabaseAdmin
    .from("gift_cards")
    .insert({
      code,
      initial_amount: parsed.data.amount,
      balance: parsed.data.amount,
      sender_name: "TouchGift Admin",
      recipient_name: parsed.data.recipient_name?.trim() || null,
      recipient_phone: parsed.data.recipient_phone?.trim() || null,
      recipient_email: parsed.data.recipient_email?.trim() || null,
      message: parsed.data.message?.trim() || null,
      status: "active",
      is_redeemed: false,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await recordAdminAudit({
    action: "gift_card.create",
    entity_type: "gift_cards",
    entity_id: data.id,
    summary: `Issued KES ${parsed.data.amount} gift card (${code})`,
  });

  return NextResponse.json({ giftCard: data }, { status: 201 });
}

export async function PATCH(req: Request) {
  const denied = await guard();
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = PatchProgramSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const p = parsed.data;

  if (p.action === "toggle_gift_card") {
    const { data, error } = await supabaseAdmin
      .from("gift_cards")
      .update({ status: p.status })
      .eq("id", p.id)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await recordAdminAudit({
      action: "gift_card.status",
      entity_type: "gift_cards",
      entity_id: p.id,
      summary: `Set gift card ${data.code} to ${p.status}`,
    });
    return NextResponse.json({ giftCard: data });
  }

  if (p.action === "pool_status") {
    const { data, error } = await supabaseAdmin
      .from("corporate_gift_pools")
      .update({ status: p.status })
      .eq("id", p.id)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await recordAdminAudit({
      action: "pool.status",
      entity_type: "corporate_gift_pools",
      entity_id: p.id,
      summary: `Moved gift pool "${data.title}" to ${p.status}`,
    });
    return NextResponse.json({ pool: data });
  }

  if (p.action === "verify_corporate") {
    const updates: Record<string, unknown> = { is_verified: p.is_verified };
    if (p.credit_limit !== undefined) updates.credit_limit = p.credit_limit;
    const { data, error } = await supabaseAdmin
      .from("corporate_accounts")
      .update(updates)
      .eq("id", p.id)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await recordAdminAudit({
      action: "corporate_account.verify",
      entity_type: "corporate_accounts",
      entity_id: p.id,
      summary: `${p.is_verified ? "Verified" : "Unverified"} B2B account "${data.company_name}"`,
    });
    return NextResponse.json({ account: data });
  }

  const { data, error } = await supabaseAdmin
    .from("corporate_inquiries")
    .update({ status: p.status, updated_at: new Date().toISOString() })
    .eq("id", p.id)
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await recordAdminAudit({
    action: "corporate_inquiry.status",
    entity_type: "corporate_inquiries",
    entity_id: p.id,
    summary: `Moved inquiry ${data.ref_code} to ${p.status}`,
  });

  return NextResponse.json({ inquiry: data });
}
