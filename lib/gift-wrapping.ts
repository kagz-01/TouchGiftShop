export type WrapCategoryId =
  | "paper_fabric"
  | "woven_baskets"
  | "luxury_boxes"
  | "wooden_crates";

export type WrapType =
  | "none"
  | "festive-gold"
  | "velvet-pouch"
  | "kikoy-fabric-wrap"
  | "woven-kiondo"
  | "makuti-woven-basket"
  | "open-round-woven"
  | "open-square-woven"
  | "clear-cylinder-gold"
  | "keepsake-champagne"
  | "magnetic-black"
  | "round-hatbox-blush"
  | "wooden-pine-crate";

export interface WrapCategory {
  id: WrapCategoryId;
  label: string;
  shortLabel: string;
  vibe: string;
}

export interface WrapOption {
  id: string;
  category: WrapCategoryId | "none";
  label: string;
  desc: string;
  price: number;
  image: string | null;
  active?: boolean;
}

export const WRAP_CATEGORIES: readonly WrapCategory[] = [
  {
    id: "paper_fabric",
    label: "Paper & Fabric",
    shortLabel: "Paper & Fabric",
    vibe: "Classic papers, velvet pouches & Kenyan Kikoy cloths",
  },
  {
    id: "woven_baskets",
    label: "Woven Baskets",
    shortLabel: "Baskets",
    vibe: "Handcrafted Kenyan sisal Kiondo, Makuti & hamper trays",
  },
  {
    id: "luxury_boxes",
    label: "Luxury Boxes",
    shortLabel: "Luxury Boxes",
    vibe: "Rigid keepsake, magnetic, crystal-view & hat boxes",
  },
  {
    id: "wooden_crates",
    label: "Wooden Crates",
    shortLabel: "Crates",
    vibe: "Solid pine crates finished with satin ribbon",
  },
] as const;

export const WRAP_OPTIONS: readonly WrapOption[] = [
  {
    id: "none",
    category: "none",
    label: "No Wrapping (Eco Standard)",
    desc: "Delivered in secure, recyclable protective packaging.",
    price: 0,
    image: null,
  },
  // 1. Paper & Fabric Wraps
  {
    id: "festive-gold",
    category: "paper_fabric",
    label: "Royal Burgundy & Gold Foil Wrap",
    desc: "Classic festive & milestone gift wrap",
    price: 300,
    image: "/wraps/festive-gold.webp",
  },
  {
    id: "velvet-pouch",
    category: "paper_fabric",
    label: "Emerald Velvet & Wax Seal Pouch",
    desc: "Jewelry, medals, watches & small keepsakes",
    price: 400,
    image: "/wraps/velvet-pouch.webp",
  },
  {
    id: "kikoy-fabric-wrap",
    category: "paper_fabric",
    label: "Artisan Kenyan Kikoy Cloth Wrap",
    desc: "Reusable zero-waste cultural gift wrap",
    price: 450,
    image: "/wraps/kikoy-fabric-wrap.webp",
  },
  // 2. Traditional Woven Baskets
  {
    id: "woven-kiondo",
    category: "woven_baskets",
    label: "Heritage Sisal Kiondo Basket",
    desc: "Iconic reusable leather-handle Kenyan tote",
    price: 550,
    image: "/wraps/woven-kiondo.webp",
  },
  {
    id: "makuti-woven-basket",
    category: "woven_baskets",
    label: "Coastal Makuti Palm Basket",
    desc: "Rustic coastal-style open gift basket",
    price: 600,
    image: "/wraps/makuti-woven-basket.webp",
  },
  {
    id: "open-round-woven",
    category: "woven_baskets",
    label: "Round Seagrass & Sisal Hamper Tray",
    desc: "Gourmet treats, wine & spa bundles",
    price: 700,
    image: "/wraps/open-round-woven.webp",
  },
  {
    id: "open-square-woven",
    category: "woven_baskets",
    label: "Square Rattan Wicker Hamper Tray",
    desc: "Corporate hampers & multi-item sets",
    price: 750,
    image: "/wraps/open-square-woven.webp",
  },
  // 3. Luxury Keepsake Boxes
  {
    id: "clear-cylinder-gold",
    category: "luxury_boxes",
    label: "Crystal-View Cylinder Display Box",
    desc: "Showcasing trophies, glassware & florals",
    price: 950,
    image: "/wraps/clear-cylinder-gold.webp",
  },
  {
    id: "keepsake-champagne",
    category: "luxury_boxes",
    label: "Champagne Linen Hardcover Box",
    desc: "Weddings, anniversaries & luxury gifting",
    price: 1000,
    image: "/wraps/keepsake-champagne.webp",
  },
  {
    id: "magnetic-black",
    category: "luxury_boxes",
    label: "Obsidian Matte Magnetic Box",
    desc: "Executive gifts, plaques & VIP bundles",
    price: 1000,
    image: "/wraps/magnetic-black.webp",
  },
  {
    id: "round-hatbox-blush",
    category: "luxury_boxes",
    label: "Blush Velvet Round Hat Box",
    desc: "Romantic bouquets, fragrances & bridal gifts",
    price: 1100,
    image: "/wraps/round-hatbox-blush.webp",
  },
  // 4. Wooden Crates
  {
    id: "wooden-pine-crate",
    category: "wooden_crates",
    label: "Artisan Pine Wood Crate",
    desc: "Wine bottles, coffee sets & executive hampers",
    price: 850,
    image: "/wraps/wooden-pine-crate.webp",
  },
] as const;

const LEGACY_WRAP_ALIASES: Record<string, string> = {
  classic: "festive-gold",
  woven: "woven-kiondo",
  premium_box: "magnetic-black",
};

export function normalizeWrapType(
  raw?: string | null,
  options: readonly WrapOption[] = WRAP_OPTIONS
): string {
  if (!raw) return "none";
  const trimmed = raw.trim();
  const mapped = trimmed in LEGACY_WRAP_ALIASES ? LEGACY_WRAP_ALIASES[trimmed] : trimmed;
  const exact = options.find((opt) => opt.id === mapped && opt.active !== false);
  return exact ? exact.id : "none";
}

export function getWrapOption(
  id?: string | null,
  options: readonly WrapOption[] = WRAP_OPTIONS
): WrapOption {
  const pool = options.length > 0 ? options : WRAP_OPTIONS;
  const normalized = normalizeWrapType(id, pool);
  return (
    pool.find((opt) => opt.id === normalized) ??
    pool.find((opt) => opt.id === "none") ??
    WRAP_OPTIONS[0]
  );
}

export function getWrapPrice(
  id?: string | null,
  options: readonly WrapOption[] = WRAP_OPTIONS
): number {
  return getWrapOption(id, options).price;
}

export function getCategoryLabel(category: WrapCategoryId | "none"): string {
  if (category === "none") return "Eco Standard";
  return WRAP_CATEGORIES.find((c) => c.id === category)?.label ?? "Gift Wrap";
}
