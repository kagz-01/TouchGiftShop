import { NextResponse } from "next/server";
import crypto from "crypto";
import { processSuccessfulPayment, processFailedPayment } from "@/lib/payment-settlement";

const DEFAULT_TOUCHAWARDS_WEBHOOK_URL = "https://awards.touchlineltd.co.ke/api/paystack/webhook";

interface PaystackWebhookData {
  id?: number | string;
  reference?: string;
  amount?: number;
  receipt_number?: string;
  metadata?: {
    storefront?: string;
    [key: string]: unknown;
  };
}

interface PaystackWebhookPayload {
  event?: string;
  data?: PaystackWebhookData;
}

function isTouchAwardsEvent(data?: PaystackWebhookData): boolean {
  const reference = typeof data?.reference === "string" ? data.reference.trim() : "";
  return /^TA-/i.test(reference) || data?.metadata?.storefront === "TouchAwards";
}

async function forwardToTouchAwards(
  rawBody: string,
  signature: string,
  reference?: string,
): Promise<NextResponse> {
  const targetUrl =
    process.env.TOUCHAWARDS_WEBHOOK_URL?.trim() || DEFAULT_TOUCHAWARDS_WEBHOOK_URL;

  try {
    const upstream = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-paystack-signature": signature,
        "x-forwarded-by": "touchgiftshop-webhook",
      },
      body: rawBody,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!upstream.ok) {
      console.error(
        `[paystack-webhook] TouchAwards forward returned HTTP ${upstream.status} for ref: ${reference ?? "unknown"}`,
      );
      return NextResponse.json(
        {
          received: false,
          forwarded: "TouchAwards",
          upstreamStatus: upstream.status,
        },
        { status: 502 },
      );
    }

    console.log(
      `[paystack-webhook] Forwarded event for ref ${reference ?? "unknown"} to TouchAwards (${upstream.status})`,
    );
    return NextResponse.json({ received: true, forwarded: "TouchAwards" });
  } catch (err) {
    console.error(
      `[paystack-webhook] Failed forwarding ref ${reference ?? "unknown"} to TouchAwards:`,
      err,
    );
    return NextResponse.json(
      { received: false, forwarded: "TouchAwards", error: "Upstream unreachable" },
      { status: 502 },
    );
  }
}

/**
 * POST /api/payment/webhook
 *
 * Official webhook endpoint for Paystack event notifications.
 * Configured in Paystack Dashboard: Settings -> API Keys & Webhooks -> Webhook URL
 *
 * Paystack signs all webhook payloads with HMAC-SHA512 using your Secret Key.
 * Events belonging to TouchAwards (`TA-...` references or `metadata.storefront === "TouchAwards"`)
 * are forwarded verbatim with the original `x-paystack-signature` header.
 */
export async function POST(req: Request) {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    console.error("[paystack-webhook] PAYSTACK_SECRET_KEY is not configured.");
    return NextResponse.json({ error: "Gateway not configured" }, { status: 500 });
  }

  const signature = req.headers.get("x-paystack-signature");
  if (!signature) {
    console.warn("[paystack-webhook] Missing x-paystack-signature header");
    return NextResponse.json({ error: "Missing signature" }, { status: 401 });
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch (err) {
    console.error("[paystack-webhook] Failed to read raw body:", err);
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  // Cryptographically verify HMAC-SHA512 signature before parsing or routing
  const calculatedSignature = crypto
    .createHmac("sha512", secretKey)
    .update(rawBody)
    .digest("hex");

  const signatureBuffer = Buffer.from(signature, "utf8");
  const calculatedBuffer = Buffer.from(calculatedSignature, "utf8");

  if (
    signatureBuffer.length !== calculatedBuffer.length ||
    !crypto.timingSafeEqual(signatureBuffer, calculatedBuffer)
  ) {
    console.warn("[paystack-webhook] Invalid signature verification failed.");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let eventPayload: PaystackWebhookPayload;
  try {
    eventPayload = JSON.parse(rawBody) as PaystackWebhookPayload;
  } catch (err) {
    console.error("[paystack-webhook] JSON parse error:", err);
    return NextResponse.json({ error: "Malformed JSON" }, { status: 400 });
  }

  const { event, data } = eventPayload;
  console.log(`[paystack-webhook] Received event: ${event} for ref: ${data?.reference}`);

  if (isTouchAwardsEvent(data)) {
    if (req.headers.get("x-forwarded-by") === "touchgiftshop-webhook") {
      console.error("[paystack-webhook] Prevented recursive TouchAwards webhook loop.");
      return NextResponse.json({ error: "Recursive forward blocked" }, { status: 508 });
    }
    return forwardToTouchAwards(rawBody, signature, data?.reference);
  }

  try {
    if (event === "charge.success") {
      const reference = data?.reference;
      if (!reference) {
        return NextResponse.json({ received: true });
      }

      const amount = typeof data.amount === "number" ? data.amount / 100 : undefined;
      const receiptNumber =
        data.receipt_number ||
        data.reference ||
        (data.id ? String(data.id) : undefined);

      await processSuccessfulPayment({
        merchantReference: reference,
        receiptNumber,
        amount,
      });
    } else if (event === "charge.failed") {
      const reference = data?.reference;
      if (reference) {
        await processFailedPayment(reference);
      }
    }
  } catch (err) {
    console.error(`[paystack-webhook] Error processing event ${event}:`, err);
    // Return 200 to acknowledge receipt so Paystack does not flood retries on application errors
    return NextResponse.json({ received: true, error: "Processing failed" });
  }

  return NextResponse.json({ received: true });
}

