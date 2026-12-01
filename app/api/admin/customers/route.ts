import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";
import { recordAdminAudit } from "@/lib/site-config";
import { sendEmail } from "@/lib/notifications";
import { SITE_URL } from "@/lib/seo-schema";

const RECIPIENT_LABELS_KEY = "recipient_labels";
const OWNER_PROTECTED_EMAILS = new Set(["info@touchgiftshop.co.ke", "hello@touchgiftshop.co.ke"]);

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizePhoneInput(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/[\s()-]/g, "");
  if (!cleaned) return null;
  if (/^0[17]\d{8}$/.test(cleaned)) return `+254${cleaned.slice(1)}`;
  if (/^254[17]\d{8}$/.test(cleaned)) return `+${cleaned}`;
  return cleaned;
}

async function dispatchPlatformEmail(to: string, subject: string, html: string, text: string) {
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(resendKey);
      const from =
        process.env.RESEND_FROM_EMAIL || "TouchGift Shop <noreply@touchgiftshop.co.ke>";
      const res = await resend.emails.send({
        from,
        to: [to],
        subject,
        html,
        text,
      });
      if (res.error) {
        return { ok: false, provider: "resend", error: res.error.message };
      }
      return { ok: true, provider: "resend" };
    } catch (err) {
      return {
        ok: false,
        provider: "resend",
        error: err instanceof Error ? err.message : "Resend error",
      };
    }
  }

  const sg = await sendEmail(to, subject, html, text);
  if (sg.success) {
    return { ok: true, provider: "sendgrid" };
  }
  return {
    ok: false,
    provider: sg.reason || "none",
    error: sg.reason || "No email provider configured",
  };
}

function buildBrandedEmailHtml(subject: string, greeting: string, bodyHtml: string, cta?: { label: string; url: string }) {
  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:24px;background:#FAF7F5;font-family:Arial,Helvetica,sans-serif;color:#1A000A;">
    <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E0DC;border-radius:16px;overflow:hidden;">
      <div style="background:#1A000A;padding:20px 28px;border-bottom:3px solid #D4A853;">
        <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#D4A853;font-weight:bold;">TouchGift Kenya</p>
        <h1 style="margin:6px 0 0;font-size:20px;color:#FFFFFF;">${escapeHtml(subject)}</h1>
      </div>
      <div style="padding:28px;font-size:14px;line-height:1.6;color:#2E1A23;">
        <p style="margin:0 0 14px;font-weight:bold;color:#1A000A;">${escapeHtml(greeting)}</p>
        ${bodyHtml}
        ${
          cta
            ? `<div style="margin:24px 0 10px;">
                <a href="${escapeHtml(cta.url)}" style="display:inline-block;padding:12px 24px;background:#9B1B5A;color:#FFFFFF;text-decoration:none;font-weight:bold;border-radius:10px;font-size:14px;">
                  ${escapeHtml(cta.label)}
                </a>
              </div>`
            : ""
        }
      </div>
      <div style="background:#FAF7F5;padding:16px 28px;border-top:1px solid #E7E0DC;font-size:11px;color:#6E5C64;">
        TouchGift Shop · Viewpark Towers, Utalii Street, Nairobi · WhatsApp +254 183 172 111<br/>
        Reply to info@touchgiftshop.co.ke anytime to update your preferences or opt out of seasonal emails.
      </div>
    </div>
  </body>
</html>`;
}

export async function GET(req: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();

  // 1. Load registered Auth users (paginated up to 2,000 accounts)
  const authUsers: Array<{
    id: string;
    email?: string | null;
    phone?: string | null;
    created_at?: string;
    last_sign_in_at?: string | null;
    email_confirmed_at?: string | null;
    banned_until?: string | null;
    app_metadata?: Record<string, unknown>;
    user_metadata?: Record<string, unknown>;
  }> = [];

  for (let page = 1; page <= 10; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error || !data?.users?.length) break;
    authUsers.push(...data.users);
    if (data.users.length < 200) break;
  }

  // 2. Load profiles, orders, and recipient labels in parallel
  const [profilesRes, ordersRes, recipientLabelsRes] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("id, username, full_name, phone, email, avatar_url, created_at, updated_at"),
    supabaseAdmin
      .from("orders")
      .select(
        "id, user_id, recipient_name, recipient_phone, sender_name, sender_email, delivery_address, total_amount, status, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(5000),
    supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", RECIPIENT_LABELS_KEY)
      .maybeSingle(),
  ]);

  const profileById = new Map<
    string,
    {
      id: string;
      username: string | null;
      full_name: string | null;
      phone: string | null;
      email: string | null;
      avatar_url: string | null;
      created_at: string;
      updated_at: string;
    }
  >();
  for (const p of profilesRes.data ?? []) {
    profileById.set(p.id, p);
  }

  const recipientLabels = ((recipientLabelsRes.data?.value ?? {}) as Record<
    string,
    { label?: string; note?: string; relationship?: string }
  >);

  const userOrderStats = new Map<
    string,
    { ordersCount: number; totalSpent: number; lastOrderAt: string | null }
  >();
  const recipientMap = new Map<
    string,
    {
      key: string;
      recipientName: string;
      recipientPhone: string;
      lastAddress: string | null;
      ordersCount: number;
      totalGifted: number;
      lastGiftAt: string;
      lastSenderName: string | null;
    }
  >();

  for (const ord of ordersRes.data ?? []) {
    const amt = Number(ord.total_amount) || 0;
    const isPaidLike = ord.status !== "failed" && ord.status !== "cancelled" && ord.status !== "refunded";

    if (ord.user_id) {
      const cur = userOrderStats.get(ord.user_id) ?? {
        ordersCount: 0,
        totalSpent: 0,
        lastOrderAt: null,
      };
      cur.ordersCount++;
      if (isPaidLike) cur.totalSpent += amt;
      if (!cur.lastOrderAt || ord.created_at > cur.lastOrderAt) {
        cur.lastOrderAt = ord.created_at;
      }
      userOrderStats.set(ord.user_id, cur);
    }

    const rPhone = (ord.recipient_phone || "").trim();
    const rName = (ord.recipient_name || "").trim();
    if (rPhone || rName) {
      const key = (rPhone || rName.toLowerCase()).replace(/\s+/g, "");
      const existing = recipientMap.get(key);
      if (!existing) {
        recipientMap.set(key, {
          key,
          recipientName: rName || "Gift Recipient",
          recipientPhone: rPhone,
          lastAddress: ord.delivery_address || null,
          ordersCount: 1,
          totalGifted: isPaidLike ? amt : 0,
          lastGiftAt: ord.created_at,
          lastSenderName: ord.sender_name || ord.sender_email || null,
        });
      } else {
        existing.ordersCount++;
        if (isPaidLike) existing.totalGifted += amt;
        if (ord.created_at > existing.lastGiftAt) {
          existing.lastGiftAt = ord.created_at;
          if (ord.delivery_address) existing.lastAddress = ord.delivery_address;
          if (ord.sender_name || ord.sender_email) {
            existing.lastSenderName = ord.sender_name || ord.sender_email || null;
          }
        }
      }
    }
  }

  const nowMs = Date.now();
  let accounts = authUsers.map((u) => {
    const prof = profileById.get(u.id);
    const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
    const appMeta = (u.app_metadata ?? {}) as Record<string, unknown>;
    const ordStats = userOrderStats.get(u.id);
    const bannedUntilMs = u.banned_until ? new Date(u.banned_until).getTime() : 0;

    return {
      id: u.id,
      fullName:
        prof?.full_name ||
        (typeof meta.full_name === "string" ? meta.full_name : null) ||
        (typeof meta.name === "string" ? meta.name : null) ||
        "",
      username: prof?.username || null,
      email: u.email || prof?.email || null,
      phone: prof?.phone || u.phone || null,
      avatarUrl: prof?.avatar_url || (typeof meta.avatar_url === "string" ? meta.avatar_url : null),
      adminLabel: typeof appMeta.admin_label === "string" ? appMeta.admin_label : "",
      adminNotes: typeof appMeta.admin_notes === "string" ? appMeta.admin_notes : "",
      marketingOptOut: appMeta.marketing_opt_out === true,
      provider: typeof appMeta.provider === "string" ? appMeta.provider : "email",
      emailConfirmed: Boolean(u.email_confirmed_at),
      isBanned: Number.isFinite(bannedUntilMs) && bannedUntilMs > nowMs,
      ordersCount: ordStats?.ordersCount ?? 0,
      totalSpent: ordStats?.totalSpent ?? 0,
      lastOrderAt: ordStats?.lastOrderAt ?? null,
      createdAt: u.created_at || prof?.created_at || new Date().toISOString(),
      lastSignInAt: u.last_sign_in_at ?? null,
    };
  });

  accounts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  let recipients = Array.from(recipientMap.values())
    .map((r) => {
      const saved = recipientLabels[r.key];
      return {
        ...r,
        adminLabel: saved?.label || "",
        relationship: saved?.relationship || "",
        adminNote: saved?.note || "",
      };
    })
    .sort((a, b) => b.lastGiftAt.localeCompare(a.lastGiftAt));

  if (q) {
    accounts = accounts.filter((a) =>
      [a.fullName, a.username, a.email, a.phone, a.adminLabel, a.adminNotes]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
    recipients = recipients.filter((r) =>
      [
        r.recipientName,
        r.recipientPhone,
        r.lastAddress,
        r.lastSenderName,
        r.adminLabel,
        r.relationship,
        r.adminNote,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  return NextResponse.json({
    accounts,
    recipients,
    stats: {
      totalAccounts: authUsers.length,
      subscribedEmailCount: authUsers.filter(
        (u) => Boolean(u.email) && (u.app_metadata as Record<string, unknown> | undefined)?.marketing_opt_out !== true
      ).length,
      suspendedCount: authUsers.filter((u) => {
        const ms = u.banned_until ? new Date(u.banned_until).getTime() : 0;
        return Number.isFinite(ms) && ms > nowMs;
      }).length,
      totalRecipients: recipientMap.size,
    },
    emailProvider: {
      resendConfigured: Boolean(process.env.RESEND_API_KEY),
      sendgridConfigured: Boolean(process.env.SENDGRID_API_KEY && process.env.SENDGRID_FROM_EMAIL),
    },
  });
}

const PatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_account"),
    id: z.string().uuid(),
    fullName: z.string().max(120).optional(),
    username: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_]{3,30}$/, "Username must be 3–30 letters, numbers or underscores")
      .nullable()
      .optional()
      .or(z.literal("")),
    phone: z.string().max(24).nullable().optional(),
    adminLabel: z.string().max(80).optional(),
    adminNotes: z.string().max(300).optional(),
    marketingOptOut: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("toggle_ban"),
    id: z.string().uuid(),
    banned: z.boolean(),
  }),
  z.object({
    action: z.literal("name_recipient"),
    key: z.string().min(1).max(120),
    label: z.string().max(120).optional(),
    relationship: z.string().max(60).optional(),
    note: z.string().max(260).optional(),
  }),
]);

export async function PATCH(req: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = PatchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payload" },
      { status: 400 }
    );
  }

  const body = parsed.data;

  if (body.action === "update_account") {
    const { data: userRes, error: userErr } = await supabaseAdmin.auth.admin.getUserById(body.id);
    if (userErr || !userRes?.user) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    const existingUser = userRes.user;
    const normalizedPhone = normalizePhoneInput(body.phone);
    if (normalizedPhone && !/^\+?[0-9]{7,15}$/.test(normalizedPhone)) {
      return NextResponse.json(
        { error: "Phone must be 7–15 digits (e.g. +254712345678)" },
        { status: 400 }
      );
    }

    const cleanUsername = body.username === "" ? null : body.username ?? undefined;

    const { error: profErr } = await supabaseAdmin.from("profiles").upsert(
      {
        id: body.id,
        ...(body.fullName !== undefined ? { full_name: body.fullName.trim() || null } : {}),
        ...(cleanUsername !== undefined ? { username: cleanUsername } : {}),
        ...(body.phone !== undefined ? { phone: normalizedPhone } : {}),
        email: existingUser.email || null,
      },
      { onConflict: "id" }
    );

    if (profErr) {
      return NextResponse.json({ error: profErr.message }, { status: 400 });
    }

    const nextAppMeta = {
      ...(existingUser.app_metadata ?? {}),
      ...(body.adminLabel !== undefined ? { admin_label: body.adminLabel.trim() } : {}),
      ...(body.adminNotes !== undefined ? { admin_notes: body.adminNotes.trim() } : {}),
      ...(body.marketingOptOut !== undefined ? { marketing_opt_out: body.marketingOptOut } : {}),
    };

    const nextUserMeta = {
      ...(existingUser.user_metadata ?? {}),
      ...(body.fullName !== undefined ? { full_name: body.fullName.trim() } : {}),
    };

    await supabaseAdmin.auth.admin.updateUserById(body.id, {
      app_metadata: nextAppMeta,
      user_metadata: nextUserMeta,
    });

    await recordAdminAudit({
      action: "update",
      entity_type: "customer_account",
      entity_id: body.id,
      summary: `Updated customer profile ${existingUser.email || body.fullName || body.id.slice(0, 8)}`,
    });

    return NextResponse.json({ ok: true });
  }

  if (body.action === "toggle_ban") {
    const { data: userRes } = await supabaseAdmin.auth.admin.getUserById(body.id);
    if (!userRes?.user) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }
    const targetEmail = (userRes.user.email || "").toLowerCase();
    if (body.banned && OWNER_PROTECTED_EMAILS.has(targetEmail)) {
      return NextResponse.json(
        { error: "Protected store owner account cannot be suspended" },
        { status: 403 }
      );
    }

    const { error } = await supabaseAdmin.auth.admin.updateUserById(body.id, {
      ban_duration: body.banned ? "876000h" : "none",
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await recordAdminAudit({
      action: body.banned ? "suspend" : "restore",
      entity_type: "customer_account",
      entity_id: body.id,
      summary: `${body.banned ? "Suspended" : "Restored"} account ${targetEmail || body.id.slice(0, 8)}`,
    });

    return NextResponse.json({ ok: true, banned: body.banned });
  }

  // action === "name_recipient"
  const { data: existingRow } = await supabaseAdmin
    .from("site_settings")
    .select("value")
    .eq("key", RECIPIENT_LABELS_KEY)
    .maybeSingle();

  const currentMap = ((existingRow?.value ?? {}) as Record<
    string,
    { label?: string; relationship?: string; note?: string; updatedAt?: string }
  >);

  const nextMap = {
    ...currentMap,
    [body.key]: {
      label: body.label?.trim() || "",
      relationship: body.relationship?.trim() || "",
      note: body.note?.trim() || "",
      updatedAt: new Date().toISOString(),
    },
  };

  const { error: upsertErr } = await supabaseAdmin
    .from("site_settings")
    .upsert({ key: RECIPIENT_LABELS_KEY, value: nextMap, updated_at: new Date().toISOString() });

  if (upsertErr) {
    return NextResponse.json({ error: upsertErr.message }, { status: 500 });
  }

  await recordAdminAudit({
    action: "update",
    entity_type: "recipient_label",
    entity_id: body.key,
    summary: `Tagged recipient "${body.label || body.key}"`,
  });

  return NextResponse.json({ ok: true });
}

const PostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("reset_password"),
    id: z.string().uuid(),
    sendEmailNotification: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("send_campaign"),
    subject: z.string().trim().min(3).max(160),
    message: z.string().trim().min(10).max(4000),
    ctaLabel: z.string().trim().max(50).optional(),
    ctaPath: z.string().trim().max(200).optional(),
    recipientIds: z.array(z.string().uuid()).min(1).max(150),
  }),
]);

export async function POST(req: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = PostSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid request" },
      { status: 400 }
    );
  }

  const body = parsed.data;

  if (body.action === "reset_password") {
    const { data: userRes, error: userErr } = await supabaseAdmin.auth.admin.getUserById(body.id);
    if (userErr || !userRes?.user) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }
    const email = userRes.user.email;
    if (!email) {
      return NextResponse.json(
        { error: "This user signed up with phone only and has no email for password reset." },
        { status: 400 }
      );
    }

    const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email,
      options: { redirectTo: `${SITE_URL}/reset-password` },
    });

    if (linkErr || !linkData?.properties?.action_link) {
      return NextResponse.json(
        { error: linkErr?.message || "Failed to generate reset link" },
        { status: 500 }
      );
    }

    const actionLink = linkData.properties.action_link;
    let emailed = false;
    let emailError: string | undefined;

    if (body.sendEmailNotification !== false) {
      const html = buildBrandedEmailHtml(
        "Reset Your TouchGift Password",
        "Hi there,",
        `<p>Our TouchGift support team generated a secure password reset link for your account (<strong>${escapeHtml(email)}</strong>).</p>
         <p>Click the button below to choose a new password. If you didn't expect this, you can safely ignore it.</p>`,
        { label: "Reset My Password", url: actionLink }
      );
      const sent = await dispatchPlatformEmail(
        email,
        "Reset Your TouchGift Password",
        html,
        `Reset your TouchGift password using this link: ${actionLink}`
      );
      emailed = sent.ok;
      if (!sent.ok) emailError = sent.error;
    }

    await recordAdminAudit({
      action: "password_reset",
      entity_type: "customer_account",
      entity_id: body.id,
      summary: `Generated password reset link for ${email}${emailed ? " (emailed)" : " (copy link)"}`,
    });

    return NextResponse.json({
      ok: true,
      email,
      actionLink,
      emailed,
      emailError,
    });
  }

  // action === "send_campaign"
  const hasProvider = Boolean(
    process.env.RESEND_API_KEY || (process.env.SENDGRID_API_KEY && process.env.SENDGRID_FROM_EMAIL)
  );
  if (!hasProvider) {
    return NextResponse.json(
      {
        error:
          "No email provider key (RESEND_API_KEY or SENDGRID_API_KEY) is configured in environment variables yet. Use Export CSV or WhatsApp outreach below until an email key is added.",
        missingEmailProvider: true,
      },
      { status: 400 }
    );
  }

  const targetIds = new Set(body.recipientIds);
  const targetUsers: Array<{ id: string; email: string; name: string }> = [];

  for (let page = 1; page <= 10; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data?.users?.length) break;
    for (const u of data.users) {
      if (!targetIds.has(u.id)) continue;
      const appMeta = (u.app_metadata ?? {}) as Record<string, unknown>;
      const userMeta = (u.user_metadata ?? {}) as Record<string, unknown>;
      if (!u.email || appMeta.marketing_opt_out === true) continue;
      targetUsers.push({
        id: u.id,
        email: u.email,
        name:
          (typeof userMeta.full_name === "string" && userMeta.full_name) ||
          (typeof userMeta.name === "string" && userMeta.name) ||
          "Friend",
      });
    }
    if (data.users.length < 200) break;
  }

  const ctaUrl = body.ctaPath
    ? body.ctaPath.startsWith("http")
      ? body.ctaPath
      : `${SITE_URL}${body.ctaPath.startsWith("/") ? body.ctaPath : `/${body.ctaPath}`}`
    : `${SITE_URL}/shop`;

  let sentCount = 0;
  let failedCount = 0;
  const paragraphs = body.message
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px;">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
    .join("");

  for (const user of targetUsers) {
    const html = buildBrandedEmailHtml(
      body.subject,
      `Hi ${user.name},`,
      paragraphs,
      body.ctaLabel ? { label: body.ctaLabel, url: ctaUrl } : undefined
    );
    const res = await dispatchPlatformEmail(user.email, body.subject, html, body.message);
    if (res.ok) sentCount++;
    else failedCount++;
  }

  await recordAdminAudit({
    action: "campaign_email",
    entity_type: "customer_campaign",
    summary: `Sent festive/promo email "${body.subject}" to ${sentCount} customer(s) (${failedCount} failed)`,
  });

  return NextResponse.json({
    ok: true,
    sentCount,
    failedCount,
    skippedCount: body.recipientIds.length - targetUsers.length,
  });
}

export async function DELETE(req: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id") || "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  const { data: userRes } = await supabaseAdmin.auth.admin.getUserById(id);
  if (!userRes?.user) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }
  const email = (userRes.user.email || "").toLowerCase();
  if (OWNER_PROTECTED_EMAILS.has(email)) {
    return NextResponse.json(
      { error: "Protected store owner account cannot be deleted" },
      { status: 403 }
    );
  }

  const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await recordAdminAudit({
    action: "delete",
    entity_type: "customer_account",
    entity_id: id,
    summary: `Permanently removed account ${email || id.slice(0, 8)} (past order ledger retained)`,
  });

  return NextResponse.json({ ok: true });
}
