import { supabaseAdmin } from "@/lib/supabase";

export const ORDER_BREAKDOWNS_KEY = "order_price_breakdowns";

export interface OrderPriceBreakdown {
  orderId: string;
  itemsTotal: number;
  baseDeliveryFee: number;
  slotExtraFee: number;
  slotName?: string | null;
  deliveryDate?: string | null;
  wrappingCost: number;
  wrappingLabel?: string | null;
  deliveryMode?: "area" | "live_pin" | "recipient_pin";
  paidTotal?: number;
  createdAt: string;
}

export async function getAllOrderBreakdowns(): Promise<Record<string, OrderPriceBreakdown>> {
  try {
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", ORDER_BREAKDOWNS_KEY)
      .maybeSingle();

    if (error || !data?.value || typeof data.value !== "object" || Array.isArray(data.value)) {
      return {};
    }
    return data.value as Record<string, OrderPriceBreakdown>;
  } catch {
    return {};
  }
}

export async function getOrderBreakdown(orderId: string): Promise<OrderPriceBreakdown | null> {
  const map = await getAllOrderBreakdowns();
  return map[orderId] ?? null;
}

export async function saveOrderBreakdown(entry: OrderPriceBreakdown): Promise<void> {
  try {
    const map = await getAllOrderBreakdowns();
    const entries = Object.entries({
      ...map,
      [entry.orderId]: entry,
    }).slice(-400);

    await supabaseAdmin.from("site_settings").upsert(
      {
        key: ORDER_BREAKDOWNS_KEY,
        value: Object.fromEntries(entries),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );
  } catch (err) {
    console.error("[order-breakdown] Failed saving breakdown:", err);
  }
}

export async function deleteOrderBreakdowns(orderIds: string[]): Promise<void> {
  if (!orderIds.length) return;
  try {
    const map = await getAllOrderBreakdowns();
    let changed = false;
    for (const id of orderIds) {
      if (id in map) {
        delete map[id];
        changed = true;
      }
    }
    if (changed) {
      await supabaseAdmin.from("site_settings").upsert(
        {
          key: ORDER_BREAKDOWNS_KEY,
          value: map,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" }
      );
    }
  } catch {
    // Non-fatal
  }
}
