import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";
import {
  deleteOrderResolution,
  generateResolutionToken,
  getOrderResolution,
  saveOrderResolution,
} from "@/lib/order-resolution";
import { recordAdminAudit } from "@/lib/site-config";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const resolution = await getOrderResolution(params.id);
  return NextResponse.json({ resolution });
}

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const { data: order } = await supabaseAdmin
    .from("orders")
    .select("id, status, sender_name, recipient_name")
    .eq("id", params.id)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const existing = await getOrderResolution(params.id);
  const suggestedProductIds = Array.isArray(body.suggestedProductIds)
    ? body.suggestedProductIds.filter((id: unknown) => typeof id === "string").slice(0, 6)
    : existing?.suggestedProductIds ?? [];

  const reason =
    typeof body.reason === "string" && body.reason.trim()
      ? body.reason.trim().slice(0, 500)
      : "We noticed your selected item just ran out of fresh stock, and we want to make sure your surprise still arrives on time.";

  const complimentaryTouch =
    typeof body.complimentaryTouch === "string" && body.complimentaryTouch.trim()
      ? body.complimentaryTouch.trim().slice(0, 160)
      : body.complimentaryTouch === null
      ? null
      : "Complimentary handwritten card & luxury ribbon upgrade on the house";

  const walletBonusPercent =
    typeof body.walletBonusPercent === "number" &&
    body.walletBonusPercent >= 0 &&
    body.walletBonusPercent <= 30
      ? Math.round(body.walletBonusPercent)
      : 10;

  const allowBrowseAll =
    typeof body.allowBrowseAll === "boolean" ? body.allowBrowseAll : true;

  const token = existing?.token || generateResolutionToken();
  const resolution = {
    orderId: params.id,
    token,
    status: "open" as const,
    reason,
    suggestedProductIds,
    allowBrowseAll,
    complimentaryTouch,
    walletBonusPercent,
    createdAt: existing?.createdAt || new Date().toISOString(),
  };

  await saveOrderResolution(resolution);

  await recordAdminAudit({
    action: "order.resolution_offer",
    entity_type: "order",
    entity_id: params.id,
    summary: `Created concierge swap/resolution link for order #${params.id.slice(0, 8)} (${suggestedProductIds.length} suggested items)`,
  });

  const origin =
    req.headers.get("origin") ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://touchgiftshop.co.ke";
  const resolveUrl = `${origin}/resolve/${params.id}?token=${token}`;

  return NextResponse.json({ resolution, resolveUrl });
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await deleteOrderResolution(params.id);
  return NextResponse.json({ success: true });
}
