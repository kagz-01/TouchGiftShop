import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verifyAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";
import { recordAdminAudit } from "@/lib/site-config";

const CreateCategorySchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(100).optional(),
  kind: z.enum(["practical", "narrative"]).optional(),
  badge: z.string().max(40).optional().nullable(),
  is_hidden: z.boolean().optional(),
  display_order: z.number().int().min(0).max(9999).optional(),
  icon_name: z.string().max(40).optional().nullable(),
});

const PatchCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(100).optional(),
  slug: z.string().min(1).max(100).optional(),
  kind: z.enum(["practical", "narrative"]).optional(),
  badge: z.string().max(40).optional().nullable(),
  is_hidden: z.boolean().optional(),
  display_order: z.number().int().min(0).max(9999).optional(),
  icon_name: z.string().max(40).optional().nullable(),
});

function toSlug(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 95);
}

async function guard() {
  const auth = await verifyAdmin();
  if (auth.ok) return null;
  return NextResponse.json(
    { error: auth.reason === "unavailable" ? "Session check unavailable" : "Unauthorized" },
    { status: auth.reason === "unavailable" ? 503 : 401 }
  );
}

function revalidateNav() {
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/shop");
}

export async function GET() {
  const denied = await guard();
  if (denied) return denied;

  const { data, error } = await supabaseAdmin
    .from("categories")
    .select("id, name, slug, kind, badge, is_hidden, display_order, icon_name, product_categories(count)")
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const categories = (data ?? []).map((c: {
    id: string;
    name: string;
    slug: string;
    kind: string;
    badge?: string | null;
    is_hidden?: boolean | null;
    display_order?: number | null;
    icon_name?: string | null;
    product_categories?: Array<{ count: number }>;
  }) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    kind: c.kind,
    badge: c.badge ?? null,
    is_hidden: Boolean(c.is_hidden),
    display_order: c.display_order ?? 100,
    icon_name: c.icon_name ?? null,
    count: c.product_categories?.[0]?.count ?? 0,
  }));

  return NextResponse.json({ categories });
}

export async function POST(req: Request) {
  const denied = await guard();
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = CreateCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const slug = toSlug(parsed.data.slug || parsed.data.name);
  if (!slug) {
    return NextResponse.json({ error: "Invalid slug" }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from("categories")
    .insert({
      name: parsed.data.name.trim(),
      slug,
      kind: parsed.data.kind ?? "practical",
      badge: parsed.data.badge || null,
      is_hidden: parsed.data.is_hidden ?? false,
      display_order: parsed.data.display_order ?? 100,
      icon_name: parsed.data.icon_name || null,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await recordAdminAudit({
    action: "category.create",
    entity_type: "categories",
    entity_id: data.id,
    summary: `Created category "${data.name}" (${data.slug})`,
  });

  revalidateNav();
  return NextResponse.json({ category: { ...data, count: 0 } }, { status: 201 });
}

export async function PATCH(req: Request) {
  const denied = await guard();
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = PatchCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { id, ...rest } = parsed.data;
  const updates: Record<string, unknown> = {};
  if (rest.name !== undefined) updates.name = rest.name.trim();
  if (rest.slug !== undefined) updates.slug = toSlug(rest.slug);
  if (rest.kind !== undefined) updates.kind = rest.kind;
  if (rest.badge !== undefined) updates.badge = rest.badge || null;
  if (rest.is_hidden !== undefined) updates.is_hidden = rest.is_hidden;
  if (rest.display_order !== undefined) updates.display_order = rest.display_order;
  if (rest.icon_name !== undefined) updates.icon_name = rest.icon_name || null;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No updates provided" }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from("categories")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await recordAdminAudit({
    action: "category.update",
    entity_type: "categories",
    entity_id: id,
    summary: `Updated category "${data.name}" (${Object.keys(updates).join(", ")})`,
    diff: updates,
  });

  revalidateNav();
  return NextResponse.json({ category: data });
}

export async function DELETE(req: Request) {
  const denied = await guard();
  if (denied) return denied;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const force = searchParams.get("force") === "true";

  if (!id) {
    return NextResponse.json({ error: "Category ID required" }, { status: 400 });
  }

  const { count } = await supabaseAdmin
    .from("product_categories")
    .select("product_id", { count: "exact", head: true })
    .eq("category_id", id);

  if ((count ?? 0) > 0 && !force) {
    return NextResponse.json(
      { error: `Category still contains ${count} product(s). Hide it instead or confirm force delete.` },
      { status: 409 }
    );
  }

  if (force) {
    await supabaseAdmin.from("product_categories").delete().eq("category_id", id);
  }

  const { error } = await supabaseAdmin.from("categories").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await recordAdminAudit({
    action: "category.delete",
    entity_type: "categories",
    entity_id: id,
    summary: `Deleted category ${id}${force ? " (forced)" : ""}`,
  });

  revalidateNav();
  return NextResponse.json({ success: true });
}
