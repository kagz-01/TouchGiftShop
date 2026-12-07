export async function sendEmail(to: string, subject: string, html: string, text?: string) {
  const apiKey = process.env.SENDGRID_API_KEY;
  const from = process.env.SENDGRID_FROM_EMAIL;
  if (!apiKey || !from) {
    console.warn("SendGrid not configured; skipping email to", to);
    return { success: false, reason: "sendgrid_not_configured" };
  }

  const body = {
    personalizations: [{ to: [{ email: to }] }],
    from: { email: from },
    subject,
    content: [
      { type: "text/plain", value: text || "" },
      { type: "text/html", value: html },
    ],
  };

  const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const txt = await res.text();
    console.error("SendGrid send failed:", res.status, txt);
    return { success: false, reason: "sendgrid_failed", status: res.status, detail: txt };
  }

  return { success: true };
}

export async function sendSms(to: string, message: string) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;
  if (!sid || !token || !from) {
    console.warn("Twilio SMS not configured; skipping SMS to", to);
    return { success: false, reason: "twilio_not_configured" };
  }

  const params = new URLSearchParams();
  params.append("To", to);
  params.append("From", from);
  params.append("Body", message);

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}` },
    body: params,
  });

  const data = await res.json();
  if (!res.ok) {
    console.error("Twilio SMS failed:", data);
    return { success: false, reason: "twilio_failed", detail: data };
  }

  return { success: true, sid: data.sid };
}

export async function sendWhatsApp(to: string, message: string) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM; // e.g. whatsapp:+1415XXX
  if (!sid || !token || !from) {
    console.warn("Twilio WhatsApp not configured; skipping WhatsApp to", to);
    return { success: false, reason: "whatsapp_not_configured" };
  }

  const params = new URLSearchParams();
  params.append("To", `whatsapp:${to}`);
  params.append("From", from);
  params.append("Body", message);

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}` },
    body: params,
  });

  const data = await res.json();
  if (!res.ok) {
    console.error("Twilio WhatsApp failed:", data);
    return { success: false, reason: "twilio_whatsapp_failed", detail: data };
  }

  return { success: true, sid: data.sid };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function deliverGiftCard(options: {
  code: string;
  amount?: number | null;
  recipientPhone?: string | null;
  recipientEmail?: string | null;
  recipientName?: string | null;
  senderName?: string | null;
  alias?: string | null;
  message?: string | null;
  methods: string[]; // e.g. ["email","sms","whatsapp"]
}) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://touchgiftshop.co.ke";
  const viewUrl = `${siteUrl}/gift-cards/view/${encodeURIComponent(options.code)}`;
  const fromLabel = options.senderName ? options.senderName : options.alias ? options.alias : "Someone Special";
  const toLabel = options.recipientName?.trim() || "there";
  const amtText =
    options.amount && options.amount > 0
      ? `KSh ${Number(options.amount).toLocaleString("en-KE")}`
      : "a TouchGift";

  const noteLine = options.message?.trim()
    ? `\n\n"${options.message.trim()}"\n`
    : "\n";

  const text = `Hi ${toLabel}! You received ${amtText} TouchGift digital gift card from ${fromLabel}.${noteLine}\nUnwrap & redeem your card (Code: ${options.code}):\n${viewUrl}`;

  const html = `
    <div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;background:#FCF6F0;padding:32px 24px;border-radius:20px;border:1px solid #ead8d0;color:#2D0A1B;">
      <div style="background:linear-gradient(135deg,#9B1B5A,#6E103E);color:#FFF3EA;border-radius:16px;padding:28px 24px;margin-bottom:24px;">
        <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.24em;text-transform:uppercase;color:#E2BD66;">TOUCH GIFT SHOP · DIGITAL GIFT CARD</p>
        <h1 style="margin:0 0 6px;font-size:28px;font-weight:700;color:#FFF3EA;">${escapeHtml(amtText)}</h1>
        <p style="margin:0;font-size:15px;color:#F8E4D9;">For <strong>${escapeHtml(toLabel)}</strong> &middot; From ${escapeHtml(fromLabel)}</p>
      </div>
      ${
        options.message?.trim()
          ? `<blockquote style="margin:0 0 20px;padding:16px 20px;background:#FFFFFF;border-left:3px solid #D4A853;border-radius:10px;font-style:italic;font-size:16px;color:#2D0A1B;">&ldquo;${escapeHtml(options.message.trim())}&rdquo;</blockquote>`
          : ""
      }
      <p style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#573242;margin:0 0 20px;">
        Spend it across 700+ gifts at TouchGift or claim into your TouchGift Wallet. Your card balance stays live until completely used (valid 3 months).
      </p>
      <div style="text-align:center;margin:24px 0;">
        <a href="${viewUrl}" style="display:inline-block;background:#9B1B5A;color:#FFFFFF;text-decoration:none;font-family:Arial,sans-serif;font-weight:700;font-size:14px;padding:14px 28px;border-radius:999px;">Unwrap &amp; Redeem Gift Card &rarr;</a>
      </div>
      <p style="font-family:monospace;text-align:center;font-size:13px;color:#7C1447;margin:0;">Code: <strong>${escapeHtml(options.code)}</strong></p>
    </div>
  `.trim();

  const results: Record<string, any> = {};

  for (const m of options.methods) {
    if (m === "email" && options.recipientEmail) {
      results.email = await sendEmail(
        options.recipientEmail,
        `You received ${amtText} TouchGift card from ${fromLabel}!`,
        html,
        text
      );
    }
    if (m === "sms" && options.recipientPhone) {
      const phone = options.recipientPhone.replace(/[^0-9+]/g, "");
      results.sms = await sendSms(phone, text);
    }
    if (m === "whatsapp" && options.recipientPhone) {
      const phone = options.recipientPhone.replace(/[^0-9+]/g, "");
      results.whatsapp = await sendWhatsApp(phone, text);
    }
  }

  return { success: true, results };
}

export async function sendPoolMilestoneAlert(options: {
  poolTitle: string;
  milestonePct: number; // 25, 50, 75, 100
  organizerEmail?: string | null;
  organizerPhone?: string | null;
  poolUrl: string;
}) {
  const { poolTitle, milestonePct, organizerEmail, organizerPhone, poolUrl } = options;
  const isGoal = milestonePct >= 100;
  
  const subject = isGoal
    ? `🎉 Goal Reached! Your gift pool "${poolTitle}" is fully funded!`
    : `Milestone Unlocked: "${poolTitle}" is ${milestonePct}% funded!`;

  const text = isGoal
    ? `Great news! Your gift pool "${poolTitle}" has reached its goal. Check it out here: ${poolUrl}`
    : `Your gift pool "${poolTitle}" has just hit the ${milestonePct}% milestone! View progress here: ${poolUrl}`;

  const html = isGoal
    ? `<p>Great news!</p><p>Your gift pool <strong>"${poolTitle}"</strong> has reached its goal.</p><p><a href="${poolUrl}">Check it out here</a></p>`
    : `<p>Your gift pool <strong>"${poolTitle}"</strong> has just hit the ${milestonePct}% milestone!</p><p><a href="${poolUrl}">View progress here</a></p>`;

  const results: Record<string, any> = {};

  if (organizerEmail) {
    results.email = await sendEmail(organizerEmail, subject, html, text);
  }
  
  if (organizerPhone) {
    const phone = organizerPhone.replace(/[^0-9+]/g, "");
    results.sms = await sendSms(phone, text);
  }

  return { success: true, results };
}
