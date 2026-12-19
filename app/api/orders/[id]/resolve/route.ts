import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
  createResolutionGiftCard,
  creditUserWallet,
  getOrderResolution,
  saveOrderResolution,
  type OrderResolution,
} from "@/lib/order-resolution";
import { getOrderBreakdown } from "@/lib/order-breakdown";
import {
  createPaymentOrder,
  getTransactionStatus,
  refundPayment,
} from "@/lib/payment";

interface OrderRow {
  id: string;
  status: string;
  product_id: string | null;
  total_amount: number;
  shipping_fee: number;
  tier_discount: number | null;
  points_discount: number | null;
  gift_card_discount: number | null;
  quantity: number | null;
  sender_name: string;
  sender_phone: string;
  recipient_name: string;
  delivery_time_window: string | null;
  gift_note: string | null;
  pesapal_tracking_id: string | null;
  refund_status: string | null;
  products: { id: string; name: string; price: number; image_url: string | null } | null;
}

function getPaidTotal(order: OrderRow, breakdownPaidTotal?: number): number {
  if (breakdownPaidTotal && breakdownPaidTotal > 0) {
    return Math.round(breakdownPaidTotal);
  }
  return Math.max(
    0,
    Math.round(
      Number(order.total_amount ?? 0) +
        Number(order.shipping_fee ?? 0) -
        Number(order.tier_discount ?? 0) -
        Number(order.points_discount ?? 0) -
        Number(order.gift_card_discount ?? 0)
    )
  );
}

function appendComplimentaryTouch(note: string | null, touch: string | null): string | null {
  if (!touch) return note;
  const tag = `[Concierge Bonus: ${touch}]`;
  if (note?.includes(tag)) return note;
  return note ? `${note}\n${tag}` : tag;
}

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  const token = new URL(req.url).searchParams.get("token")?.trim();
  if (!token) {
    return NextResponse.json({ error: "Missing resolution token" }, { status: 401 });
  }

  const resolution = await getOrderResolution(params.id);
  if (!resolution || resolution.token !== token) {
    return NextResponse.json({ error: "Resolution link not found or expired" }, { status: 404 });
  }

  const [{ data: orderData }, breakdown] = await Promise.all([
    supabaseAdmin
      .from("orders")
      .select(
        "id, status, product_id, total_amount, shipping_fee, tier_discount, points_discount, gift_card_discount, quantity, sender_name, sender_phone, recipient_name, delivery_time_window, gift_note, pesapal_tracking_id, refund_status, products(id, name, price, image_url)"
      )
      .eq("id", params.id)
      .maybeSingle(),
    getOrderBreakdown(params.id),
  ]);

  const order = orderData as unknown as OrderRow | null;
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  let suggestedProducts: Array<{
    id: string;
    name: string;
    price: number;
    image_url: string | null;
    category?: string | null;
  }> = [];

  if (resolution.suggestedProductIds.length > 0) {
    const { data: sug } = await supabaseAdmin
      .from("products")
      .select("id, name, price, image_url, category")
      .in("id", resolution.suggestedProductIds)
      .eq("is_active", true);
    suggestedProducts = sug ?? [];
  }

  let catalogProducts: Array<{
    id: string;
    name: string;
    price: number;
    image_url: string | null;
    category?: string | null;
  }> = [];

  if (resolution.allowBrowseAll) {
    const { data: all } = await supabaseAdmin
      .from("products")
      .select("id, name, price, image_url, category")
      .eq("is_active", true)
      .order("price", { ascending: true })
      .limit(60);
    catalogProducts = (all ?? []).filter((p) => p.id !== order.product_id);
  }

  const paidTotal = getPaidTotal(order, breakdown?.paidTotal);

  return NextResponse.json({
    resolution,
    order: {
      id: order.id,
      status: order.status,
      senderFirstName: (order.sender_name || "Friend").split(" ")[0],
      recipientName: order.recipient_name,
      itemCredit: Math.round(Number(order.total_amount ?? 0)),
      shippingFee: Math.round(Number(order.shipping_fee ?? 0)),
      paidTotal,
      quantity: order.quantity ?? 1,
      deliveryWindow: order.delivery_time_window,
      currentProduct: order.products,
    },
    suggestedProducts,
    catalogProducts,
  });
}

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const body = await req.json().catch(() => ({}));
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const action = typeof body.action === "string" ? body.action : "";

  if (!token) {
    return NextResponse.json({ error: "Missing resolution token" }, { status: 401 });
  }

  const resolution = await getOrderResolution(params.id);
  if (!resolution || resolution.token !== token) {
    return NextResponse.json({ error: "Resolution link not found or expired" }, { status: 404 });
  }

  const [{ data: orderData }, breakdown] = await Promise.all([
    supabaseAdmin
      .from("orders")
      .select(
        "id, status, product_id, total_amount, shipping_fee, tier_discount, points_discount, gift_card_discount, quantity, sender_name, sender_phone, recipient_name, delivery_time_window, gift_note, pesapal_tracking_id, refund_status, products(id, name, price, image_url)"
      )
      .eq("id", params.id)
      .maybeSingle(),
    getOrderBreakdown(params.id),
  ]);

  const order = orderData as unknown as OrderRow | null;
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (resolution.status === "resolved") {
    return NextResponse.json({ resolution, alreadyResolved: true });
  }

  const itemCredit = Math.round(Number(order.total_amount ?? 0));
  const paidTotal = getPaidTotal(order, breakdown?.paidTotal);
  const bonusPct = resolution.walletBonusPercent ?? 10;

  // Confirm Paystack top-up after redirect back
  if (action === "confirm_topup") {
    const prevOutcome = resolution.outcome;
    const ref = typeof body.ref === "string" ? body.ref : prevOutcome?.pendingTopupRef;
    if (!ref || !prevOutcome || prevOutcome.pendingTopupRef !== ref) {
      return NextResponse.json({ error: "Invalid top-up reference" }, { status: 400 });
    }
    const tx = await getTransactionStatus(ref);
    if (tx.status !== "completed") {
      return NextResponse.json(
        { error: "Top-up payment not confirmed yet. Please wait a moment and retry." },
        { status: 409 }
      );
    }

    const newProductId = prevOutcome.newProductId!;
    const newPrice = prevOutcome.newPrice!;
    const newProductName = prevOutcome.newProductName!;

    await supabaseAdmin
      .from("orders")
      .update({
        product_id: newProductId,
        total_amount: newPrice,
        status: "processing",
        gift_note: appendComplimentaryTouch(order.gift_note, resolution.complimentaryTouch),
      })
      .eq("id", order.id);

    const resolved: OrderResolution = {
      ...resolution,
      status: "resolved",
      resolvedAt: new Date().toISOString(),
      outcome: {
        ...prevOutcome,
        summary: `Swapped to ${newProductName} (top-up KSh ${prevOutcome.diffAmount?.toLocaleString()} confirmed). Order is now Processing.`,
      },
    };
    await saveOrderResolution(resolved);
    return NextResponse.json({ resolution: resolved });
  }

  // Swap to a chosen replacement product
  if (action === "swap") {
    const newProductId = typeof body.newProductId === "string" ? body.newProductId : "";
    const surplusMode =
      body.surplusMode === "wallet" ||
      body.surplusMode === "giftcard" ||
      body.surplusMode === "refund"
        ? body.surplusMode
        : "wallet";

    if (!newProductId) {
      return NextResponse.json({ error: "Select a replacement item" }, { status: 400 });
    }

    const { data: newProduct } = await supabaseAdmin
      .from("products")
      .select("id, name, price")
      .eq("id", newProductId)
      .eq("is_active", true)
      .maybeSingle();

    if (!newProduct) {
      return NextResponse.json({ error: "Selected product is unavailable" }, { status: 404 });
    }

    const newPrice = Math.round(Number(newProduct.price));
    const diff = newPrice - itemCredit;

    // 1) Exact match
    if (diff === 0) {
      await supabaseAdmin
        .from("orders")
        .update({
          product_id: newProduct.id,
          status: "processing",
          gift_note: appendComplimentaryTouch(order.gift_note, resolution.complimentaryTouch),
        })
        .eq("id", order.id);

      const resolved: OrderResolution = {
        ...resolution,
        status: "resolved",
        resolvedAt: new Date().toISOString(),
        outcome: {
          type: "swap_even",
          newProductId: newProduct.id,
          newProductName: newProduct.name,
          newPrice,
          diffAmount: 0,
          summary: `Swapped to ${newProduct.name} at no extra charge. Order is back in Processing!`,
        },
      };
      await saveOrderResolution(resolved);
      return NextResponse.json({ resolution: resolved });
    }

    // 2) Higher priced item -> Paystack top-up for the difference only
    if (diff > 0) {
      const origin =
        req.headers.get("origin") ||
        process.env.NEXT_PUBLIC_SITE_URL ||
        "https://touchgiftshop.co.ke";
      const pendingTopupRef = `res-${order.id.slice(0, 8)}-${Date.now()}`;
      const callbackUrl = `${origin}/resolve/${order.id}?token=${token}&topup=1&ref=${pendingTopupRef}`;

      const payment = await createPaymentOrder({
        amount: diff,
        merchantReference: pendingTopupRef,
        description: `TouchGift swap top-up: ${newProduct.name}`,
        callbackUrl,
        phoneNumber: order.sender_phone,
        name: order.sender_name,
      });

      const awaiting: OrderResolution = {
        ...resolution,
        status: "awaiting_topup",
        outcome: {
          type: "swap_topup",
          newProductId: newProduct.id,
          newProductName: newProduct.name,
          newPrice,
          diffAmount: diff,
          pendingTopupRef,
          summary: `Awaiting KSh ${diff.toLocaleString()} top-up to swap to ${newProduct.name}.`,
        },
      };
      await saveOrderResolution(awaiting);

      return NextResponse.json({
        requiresPayment: true,
        redirectUrl: payment.redirectUrl,
        diffAmount: diff,
        resolution: awaiting,
      });
    }

    // 3) Lesser priced item -> handle surplus (wallet / giftcard / refund)
    const surplus = Math.abs(diff);
    const bonusAmount = Math.round((surplus * bonusPct) / 100);

    if (surplusMode === "wallet") {
      const totalCredit = surplus + bonusAmount;
      await creditUserWallet({
        phone: order.sender_phone,
        amount: totalCredit,
        description: `Swap balance + ${bonusPct}% care bonus (Order #${order.id.slice(0, 8)})`,
        referenceType: "order_resolution",
        referenceId: order.id,
      });

      await supabaseAdmin
        .from("orders")
        .update({
          product_id: newProduct.id,
          total_amount: newPrice,
          status: "processing",
          gift_note: appendComplimentaryTouch(order.gift_note, resolution.complimentaryTouch),
        })
        .eq("id", order.id);

      const resolved: OrderResolution = {
        ...resolution,
        status: "resolved",
        resolvedAt: new Date().toISOString(),
        outcome: {
          type: "swap_wallet",
          newProductId: newProduct.id,
          newProductName: newProduct.name,
          newPrice,
          diffAmount: surplus,
          bonusAmount,
          summary: `Swapped to ${newProduct.name}! KSh ${totalCredit.toLocaleString()} (incl. KSh ${bonusAmount.toLocaleString()} care bonus) added to your Wallet.`,
        },
      };
      await saveOrderResolution(resolved);
      return NextResponse.json({ resolution: resolved });
    }

    if (surplusMode === "giftcard") {
      const totalCard = surplus + bonusAmount;
      const { code } = await createResolutionGiftCard({
        amount: totalCard,
        senderName: "TouchGift Concierge",
        recipientName: order.sender_name,
        recipientPhone: order.sender_phone,
        message: `Thank you for your patience on order #${order.id.slice(0, 8)} — enjoy KSh ${totalCard.toLocaleString()} (with +${bonusPct}% care bonus) on your next gift!`,
      });

      await supabaseAdmin
        .from("orders")
        .update({
          product_id: newProduct.id,
          total_amount: newPrice,
          status: "processing",
          gift_note: appendComplimentaryTouch(order.gift_note, resolution.complimentaryTouch),
        })
        .eq("id", order.id);

      const resolved: OrderResolution = {
        ...resolution,
        status: "resolved",
        resolvedAt: new Date().toISOString(),
        outcome: {
          type: "swap_giftcard",
          newProductId: newProduct.id,
          newProductName: newProduct.name,
          newPrice,
          diffAmount: surplus,
          bonusAmount,
          giftCardCode: code,
          summary: `Swapped to ${newProduct.name}! Your KSh ${totalCard.toLocaleString()} Gift Card (${code}) is active and ready to share.`,
        },
      };
      await saveOrderResolution(resolved);
      return NextResponse.json({ resolution: resolved });
    }

    // surplusMode === "refund"
    if (!order.pesapal_tracking_id) {
      return NextResponse.json(
        { error: "Original payment reference missing; please choose Wallet or Gift Card." },
        { status: 400 }
      );
    }

    const refRes = await refundPayment(
      order.pesapal_tracking_id,
      surplus,
      "touchgift-concierge-swap",
      `Order ${order.id.slice(0, 8)} swap surplus refund`
    );

    if (!refRes.success) {
      return NextResponse.json(
        {
          error: `Could not refund KSh ${surplus.toLocaleString()} automatically (${refRes.message}). You can keep it in your Wallet or convert to a Gift Card with +${bonusPct}% bonus instead!`,
        },
        { status: 400 }
      );
    }

    await supabaseAdmin
      .from("orders")
      .update({
        product_id: newProduct.id,
        total_amount: newPrice,
        status: "processing",
        gift_note: appendComplimentaryTouch(order.gift_note, resolution.complimentaryTouch),
      })
      .eq("id", order.id);

    const resolved: OrderResolution = {
      ...resolution,
      status: "resolved",
      resolvedAt: new Date().toISOString(),
      outcome: {
        type: "swap_refund",
        newProductId: newProduct.id,
        newProductName: newProduct.name,
        newPrice,
        diffAmount: surplus,
        summary: `Swapped to ${newProduct.name} and queued a KSh ${surplus.toLocaleString()} refund via Paystack.`,
      },
    };
    await saveOrderResolution(resolved);
    return NextResponse.json({ resolution: resolved });
  }

  // Full order conversions (no swap)
  if (action === "full_wallet") {
    const bonusAmount = Math.round((paidTotal * bonusPct) / 100);
    const totalCredit = paidTotal + bonusAmount;

    await creditUserWallet({
      phone: order.sender_phone,
      amount: totalCredit,
      description: `Order #${order.id.slice(0, 8)} converted to Wallet (+${bonusPct}% care bonus)`,
      referenceType: "order_resolution",
      referenceId: order.id,
    });

    await supabaseAdmin
      .from("orders")
      .update({ status: "cancelled" })
      .eq("id", order.id);

    const resolved: OrderResolution = {
      ...resolution,
      status: "resolved",
      resolvedAt: new Date().toISOString(),
      outcome: {
        type: "full_wallet",
        diffAmount: paidTotal,
        bonusAmount,
        summary: `KSh ${totalCredit.toLocaleString()} (KSh ${paidTotal.toLocaleString()} + KSh ${bonusAmount.toLocaleString()} care bonus) credited to your TouchGift Wallet.`,
      },
    };
    await saveOrderResolution(resolved);
    return NextResponse.json({ resolution: resolved });
  }

  if (action === "full_giftcard") {
    const bonusAmount = Math.round((paidTotal * bonusPct) / 100);
    const totalCard = paidTotal + bonusAmount;

    const { code } = await createResolutionGiftCard({
      amount: totalCard,
      senderName: "TouchGift Concierge",
      recipientName: order.sender_name,
      recipientPhone: order.sender_phone,
      message: `Your KSh ${totalCard.toLocaleString()} TouchGift Care Gift Card (with +${bonusPct}% bonus) is ready whenever you're ready to gift!`,
    });

    await supabaseAdmin
      .from("orders")
      .update({ status: "cancelled" })
      .eq("id", order.id);

    const resolved: OrderResolution = {
      ...resolution,
      status: "resolved",
      resolvedAt: new Date().toISOString(),
      outcome: {
        type: "full_giftcard",
        diffAmount: paidTotal,
        bonusAmount,
        giftCardCode: code,
        summary: `Created active Gift Card ${code} worth KSh ${totalCard.toLocaleString()} (including +${bonusPct}% care bonus).`,
      },
    };
    await saveOrderResolution(resolved);
    return NextResponse.json({ resolution: resolved });
  }

  if (action === "full_refund") {
    if (!order.pesapal_tracking_id) {
      return NextResponse.json(
        { error: "Original payment reference missing; please choose Wallet or Gift Card." },
        { status: 400 }
      );
    }

    const refRes = await refundPayment(
      order.pesapal_tracking_id,
      paidTotal,
      "touchgift-customer-choice",
      `Order ${order.id.slice(0, 8)} full resolution refund`
    );

    if (!refRes.success) {
      return NextResponse.json(
        {
          error: `Paystack could not queue the refund right now (${refRes.message}). You can take instant Wallet or Gift Card credit (+${bonusPct}% bonus), or our team will refund via M-Pesa.`,
        },
        { status: 400 }
      );
    }

    await supabaseAdmin
      .from("orders")
      .update({
        status: "refunded",
        refund_status: "completed",
        refund_message: `${refRes.message} (KES ${paidTotal.toLocaleString()})`,
        refunded_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    const resolved: OrderResolution = {
      ...resolution,
      status: "resolved",
      resolvedAt: new Date().toISOString(),
      outcome: {
        type: "full_refund",
        diffAmount: paidTotal,
        summary: `Full refund of KSh ${paidTotal.toLocaleString()} (including delivery) has been queued via Paystack.`,
      },
    };
    await saveOrderResolution(resolved);
    return NextResponse.json({ resolution: resolved });
  }

  return NextResponse.json({ error: "Unsupported resolution action" }, { status: 400 });
}
