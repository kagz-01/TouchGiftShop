import type { Product } from "@/lib/types";

const productMemo = new Map<string, { at: number; product: Product | null }>();
const MEMO_TTL_MS = 60_000;
const MEMO_MAX = 500;

export function getCachedProduct(key: string): { hit: boolean; product: Product | null } {
  const entry = productMemo.get(key);
  if (!entry) return { hit: false, product: null };
  if (Date.now() - entry.at >= MEMO_TTL_MS) {
    productMemo.delete(key);
    return { hit: false, product: null };
  }
  return { hit: true, product: entry.product };
}

export function setCachedProduct(key: string, product: Product | null): void {
  if (productMemo.size >= MEMO_MAX) {
    const oldest = productMemo.keys().next().value;
    if (oldest !== undefined) productMemo.delete(oldest);
  }
  productMemo.set(key, { at: Date.now(), product });
}

export function clearProductMemo(key?: string): void {
  if (key) {
    productMemo.delete(key);
    return;
  }
  productMemo.clear();
}
