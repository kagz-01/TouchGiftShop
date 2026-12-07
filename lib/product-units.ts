export type ProductUnitKind = "stems" | "weight" | "volume" | "pack" | "size";

export interface ProductUnitInfo {
  kind: ProductUnitKind | null;
  /** Crisp formatted badge label, e.g. "12 Stems", "Per Kg", "750 ml" */
  badgeLabel: string | null;
  /** Compact inline price suffix, e.g. "/ kg", "· 12 stems", "· 750 ml" */
  priceSuffix: string | null;
  isFlowerStems: boolean;
  baseStems: number;
}

export const MIN_FLOWER_STEMS = 12;
export const MAX_FLOWER_STEMS = 500;

interface UnitSourceProduct {
  name?: string | null;
  category?: string | null;
  price?: number | null;
  sale_price?: number | null;
  size_variants?: Array<{ name: string; priceOverride?: number }> | null;
}

function formatSpecName(raw: string): string {
  const trimmed = raw.trim();
  if (/^per\s*kg$/i.test(trimmed)) return "Per Kg";
  if (/^per\s*g$/i.test(trimmed)) return "Per Gram";
  const mlMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*(ml|l|cl)$/i);
  if (mlMatch) return `${mlMatch[1]} ${mlMatch[2].toLowerCase()}`;
  const wtMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*(kg|g|grams?)$/i);
  if (wtMatch) return `${wtMatch[1]} ${wtMatch[2].toLowerCase()}`;
  const stemMatch = trimmed.match(/^(\d+)\s*stems?$/i);
  if (stemMatch) return `${stemMatch[1]} Stems`;
  return trimmed;
}

export function parseProductUnitInfo(product: UnitSourceProduct): ProductUnitInfo {
  const variants = product.size_variants ?? [];
  const primaryRaw = variants.length === 1 ? variants[0].name : variants[0]?.name || "";
  const name = product.name || "";
  const category = (product.category || "").toLowerCase();

  // Detect stem count from primary variant or product name
  const stemMatch =
    primaryRaw.match(/(\d+)\s*stems?/i) || name.match(/(\d+)\s*stems?/i);
  const isFlowerCategory =
    category.includes("flower") ||
    category.includes("rose") ||
    category.includes("bouquet");

  if (stemMatch || isFlowerCategory) {
    const baseStems = stemMatch ? Math.max(1, parseInt(stemMatch[1], 10)) : MIN_FLOWER_STEMS;
    const label =
      variants.length > 1
        ? `${variants.length} Stem Sizes`
        : `${baseStems} Stems`;
    return {
      kind: "stems",
      badgeLabel: label,
      priceSuffix: variants.length > 1 ? null : `· ${baseStems} stems`,
      isFlowerStems: true,
      baseStems,
    };
  }

  if (variants.length > 1) {
    return {
      kind: "size",
      badgeLabel: `${variants.length} Sizes`,
      priceSuffix: null,
      isFlowerStems: false,
      baseStems: MIN_FLOWER_STEMS,
    };
  }

  if (variants.length === 1) {
    const formatted = formatSpecName(primaryRaw);
    if (/kg|gram|\bg\b/i.test(primaryRaw)) {
      const isPerKg = /^per\s*kg$/i.test(primaryRaw.trim());
      return {
        kind: "weight",
        badgeLabel: formatted,
        priceSuffix: isPerKg ? "/ kg" : `· ${formatted}`,
        isFlowerStems: false,
        baseStems: MIN_FLOWER_STEMS,
      };
    }
    if (/ml|\bl\b|cl/i.test(primaryRaw)) {
      return {
        kind: "volume",
        badgeLabel: formatted,
        priceSuffix: `· ${formatted}`,
        isFlowerStems: false,
        baseStems: MIN_FLOWER_STEMS,
      };
    }
    if (/pack|pcs|piece|box|set/i.test(primaryRaw)) {
      return {
        kind: "pack",
        badgeLabel: formatted,
        priceSuffix: `· ${formatted}`,
        isFlowerStems: false,
        baseStems: MIN_FLOWER_STEMS,
      };
    }
    return {
      kind: "size",
      badgeLabel: formatted,
      priceSuffix: `· ${formatted}`,
      isFlowerStems: false,
      baseStems: MIN_FLOWER_STEMS,
    };
  }

  // Fallback: detect bottle volume directly in product name (e.g. "750ML")
  const nameVol = name.match(/\b(\d+(?:\.\d+)?)\s*(ml|l)\b/i);
  if (nameVol) {
    const vol = `${nameVol[1]} ${nameVol[2].toLowerCase()}`;
    return {
      kind: "volume",
      badgeLabel: vol,
      priceSuffix: `· ${vol}`,
      isFlowerStems: false,
      baseStems: MIN_FLOWER_STEMS,
    };
  }

  return {
    kind: null,
    badgeLabel: null,
    priceSuffix: null,
    isFlowerStems: false,
    baseStems: MIN_FLOWER_STEMS,
  };
}

/**
 * Computes the real-time total price for a custom stem count based on the
 * product's own current per-stem rate. Enforces minimum 12 stems.
 */
export function computeCustomStemPrice(
  basePrice: number,
  baseStems: number,
  customStems: number
): number {
  const safeBaseStems = Math.max(1, baseStems);
  const safeCustom = Math.max(MIN_FLOWER_STEMS, Math.min(MAX_FLOWER_STEMS, Math.floor(customStems)));
  return Math.round((Number(basePrice) / safeBaseStems) * safeCustom);
}
