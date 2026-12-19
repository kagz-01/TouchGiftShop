import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabase";

export const ORDER_RECONCILIATIONS_KEY = "order_reconciliations";

export type ReconciliationMethod =
  | "mpesa_manual"
  | "paystack"
  | "bank_transfer"
  | "wallet"
  | "gift_card"
  | "cash"
  | "other";

export interface OrderReconciliationEntry {
  id: string;
  orderId: string;
  fromStatus: string;
  toStatus: string;
  paymentMethod: ReconciliationMethod;
  amount: number;
  proofReference: string;
  proofUrl?: string | null;
  note: string;
  createdAt: string;
}

export async function getAllOrderReconciliations(): Promise<
  Record<string, OrderReconciliationEntry[]>
> {
  try {
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", ORDER_RECONCILIATIONS_KEY)
      .maybeSingle();

    if (error || !data?.value || typeof data.value !== "object" || Array.isArray(data.value)) {
      return {};
    }
    return data.value as Record<string, OrderReconciliationEntry[]>;
  } catch {
    return {};
  }
}

export async function getOrderReconciliations(
  orderId: string
): Promise<OrderReconciliationEntry[]> {
  const map = await getAllOrderReconciliations();
  return Array.isArray(map[orderId]) ? map[orderId] : [];
}

export async function appendOrderReconciliation(
  input: Omit<OrderReconciliationEntry, "id" | "createdAt">
): Promise<{ entry: OrderReconciliationEntry; entries: OrderReconciliationEntry[] }> {
  const map = await getAllOrderReconciliations();
  const existing = Array.isArray(map[input.orderId]) ? map[input.orderId] : [];

  const entry: OrderReconciliationEntry = {
    ...input,
    id: crypto.randomBytes(6).toString("hex"),
    createdAt: new Date().toISOString(),
  };

  const nextEntries = [entry, ...existing].slice(0, 25);
  const allEntries = Object.entries({
    ...map,
    [input.orderId]: nextEntries,
  }).slice(-300);

  await supabaseAdmin.from("site_settings").upsert(
    {
      key: ORDER_RECONCILIATIONS_KEY,
      value: Object.fromEntries(allEntries),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );

  return { entry, entries: nextEntries };
}
