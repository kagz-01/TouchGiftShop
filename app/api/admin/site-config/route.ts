import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { verifyAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";
import {
  getSiteConfig,
  recordAdminAudit,
  SITE_CONFIG_KEY,
  SiteConfigSchema,
  DEFAULT_SITE_CONFIG,
} from "@/lib/site-config";

export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason === "unavailable" ? "Session check unavailable" : "Unauthorized" },
      { status: auth.reason === "unavailable" ? 503 : 401 }
    );
  }

  const { config, updatedAt } = await getSiteConfig();
  return NextResponse.json({
    config,
    defaults: DEFAULT_SITE_CONFIG,
    updatedAt,
  });
}

export async function PUT(req: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason === "unavailable" ? "Session check unavailable" : "Unauthorized" },
      { status: auth.reason === "unavailable" ? 503 : 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = SiteConfigSchema.safeParse(
    (body as { config?: unknown })?.config ?? body
  );

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  const { error } = await supabaseAdmin.from("site_settings").upsert(
    {
      key: SITE_CONFIG_KEY,
      value: parsed.data,
      updated_at: nowIso,
    },
    { onConflict: "key" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await recordAdminAudit({
    action: "site_config.update",
    entity_type: "site_settings",
    entity_id: SITE_CONFIG_KEY,
    summary: `Updated storefront config (${parsed.data.megaMenuTabs.length} tabs, ${parsed.data.announcements.length} announcements)`,
  });

  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/cart");
  revalidatePath("/checkout");

  return NextResponse.json({ config: parsed.data, updatedAt: nowIso });
}
