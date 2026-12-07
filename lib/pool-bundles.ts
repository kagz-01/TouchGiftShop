import { supabaseAdmin } from "@/lib/supabase";
import type { PoolSelectedItem } from "@/lib/pool-draft";

export const POOL_BUNDLES_KEY = "pool_item_bundles";

async function readAllBundles(): Promise<Record<string, PoolSelectedItem[]>> {
  try {
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", POOL_BUNDLES_KEY)
      .maybeSingle();

    if (error || !data?.value || typeof data.value !== "object" || Array.isArray(data.value)) {
      return {};
    }
    return data.value as Record<string, PoolSelectedItem[]>;
  } catch {
    return {};
  }
}

export async function getPoolBundle(poolId: string): Promise<PoolSelectedItem[]> {
  const map = await readAllBundles();
  return Array.isArray(map[poolId]) ? map[poolId] : [];
}

export async function savePoolBundle(
  poolId: string,
  items: PoolSelectedItem[]
): Promise<void> {
  if (!items || items.length === 0) return;
  try {
    const map = await readAllBundles();
    const entries = Object.entries({
      ...map,
      [poolId]: items,
    }).slice(-300);

    await supabaseAdmin.from("site_settings").upsert(
      {
        key: POOL_BUNDLES_KEY,
        value: Object.fromEntries(entries),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );
  } catch (err) {
    console.error("[pool-bundles] Failed saving bundle:", err);
  }
}
