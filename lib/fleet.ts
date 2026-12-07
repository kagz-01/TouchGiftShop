import { supabaseAdmin } from "@/lib/supabase";

export const FLEET_RIDERS_KEY = "delivery_fleet_riders";
export const FLEET_ASSIGNMENTS_KEY = "delivery_fleet_assignments";

export interface FleetRider {
  id: string;
  name: string;
  phone: string;
  vehicle?: string;
}

export interface RiderAssignment {
  orderId: string;
  riderName: string;
  riderPhone: string;
  riderVehicle?: string;
  assignedAt: string;
}

async function readSettingJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", key)
      .maybeSingle();

    if (error || !data?.value) return fallback;
    return data.value as T;
  } catch {
    return fallback;
  }
}

async function writeSettingJson(key: string, value: unknown): Promise<void> {
  const { error } = await supabaseAdmin
    .from("site_settings")
    .upsert(
      { key, value, updated_at: new Date().toISOString() },
      { onConflict: "key" }
    );

  if (error) {
    throw new Error(`Failed saving ${key}: ${error.message}`);
  }
}

export async function getFleetRiders(): Promise<FleetRider[]> {
  const list = await readSettingJson<FleetRider[]>(FLEET_RIDERS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export async function upsertFleetRider(input: {
  name: string;
  phone: string;
  vehicle?: string;
}): Promise<FleetRider[]> {
  const riders = await getFleetRiders();
  const cleanPhone = input.phone.trim();
  const cleanName = input.name.trim();
  const existingIdx = riders.findIndex(
    (r) =>
      r.phone.replace(/\D/g, "") === cleanPhone.replace(/\D/g, "") ||
      r.name.toLowerCase() === cleanName.toLowerCase()
  );

  const nextRider: FleetRider = {
    id: existingIdx >= 0 ? riders[existingIdx].id : `rider-${Date.now()}`,
    name: cleanName,
    phone: cleanPhone,
    vehicle: input.vehicle?.trim() || undefined,
  };

  const nextList =
    existingIdx >= 0
      ? riders.map((r, i) => (i === existingIdx ? nextRider : r))
      : [nextRider, ...riders].slice(0, 30);

  await writeSettingJson(FLEET_RIDERS_KEY, nextList);
  return nextList;
}

export async function removeFleetRider(id: string): Promise<FleetRider[]> {
  const riders = await getFleetRiders();
  const nextList = riders.filter((r) => r.id !== id);
  await writeSettingJson(FLEET_RIDERS_KEY, nextList);
  return nextList;
}

export async function getAllRiderAssignments(): Promise<Record<string, RiderAssignment>> {
  const map = await readSettingJson<Record<string, RiderAssignment>>(FLEET_ASSIGNMENTS_KEY, {});
  return map && typeof map === "object" && !Array.isArray(map) ? map : {};
}

export async function getOrderRiderAssignment(orderId: string): Promise<RiderAssignment | null> {
  const map = await getAllRiderAssignments();
  return map[orderId] ?? null;
}

export async function saveOrderRiderAssignment(assignment: RiderAssignment): Promise<void> {
  const map = await getAllRiderAssignments();
  const entries = Object.entries({
    ...map,
    [assignment.orderId]: assignment,
  });
  // Keep latest 300 dispatch assignments bounded in settings JSON
  const trimmed = Object.fromEntries(entries.slice(-300));
  await writeSettingJson(FLEET_ASSIGNMENTS_KEY, trimmed);
}

export async function deleteOrderRiderAssignments(orderIds: string[]): Promise<void> {
  if (!orderIds.length) return;
  try {
    const map = await getAllRiderAssignments();
    let changed = false;
    for (const id of orderIds) {
      if (id in map) {
        delete map[id];
        changed = true;
      }
    }
    if (changed) {
      await writeSettingJson(FLEET_ASSIGNMENTS_KEY, map);
    }
  } catch {
    // Non-fatal cleanup
  }
}
