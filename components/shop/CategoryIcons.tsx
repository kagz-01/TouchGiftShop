import {
  Trophy, PenLine, Coffee, Backpack, Clock, Smartphone,
  KeyRound, Gift, Shirt, Flower2, Sparkles, Apple, Wine
} from "lucide-react";

/**
 * Icon per taxonomy slug created in scripts/link_categories.py.
 * Slugs are permanent (they appear in every /shop?category=<slug> link).
 */
export const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  "awards-trophies": <Trophy className="w-4 h-4" />,
  "stationery-office": <PenLine className="w-4 h-4" />,
  drinkware: <Coffee className="w-4 h-4" />,
  bags: <Backpack className="w-4 h-4" />,
  clocks: <Clock className="w-4 h-4" />,
  "tech-gadgets": <Smartphone className="w-4 h-4" />,
  accessories: <KeyRound className="w-4 h-4" />,
  "gift-sets": <Gift className="w-4 h-4" />,
  apparel: <Shirt className="w-4 h-4" />,
  flowers: <Flower2 className="w-4 h-4" />,
  perfumes: <Sparkles className="w-4 h-4" />,
  fruits: <Apple className="w-4 h-4" />,
  drinks: <Wine className="w-4 h-4" />,
};

export function categoryIcon(slug: string): React.ReactNode {
  if (!slug) return <Sparkles className="w-4 h-4" />;
  return CATEGORY_ICONS[slug] ?? <Gift className="w-4 h-4" />;
}

/**
 * Per-category active accent for filter pills.
 * Returns Tailwind classes for [bg, text, border, shadow] when that pill is active.
 * Falls back to brand burgundy for anything not listed.
 * Purple Ban: no indigo-, violet-, purple- classes.
 */
export const CATEGORY_ACTIVE_STYLE: Record<string, string> = {
  // Fresh Fruits → forest green
  fruits:
    "bg-green-700 border-green-700 text-white shadow-[0_0_12px_rgba(21,128,61,0.45)]",
  // Flowers → rose pink (not purple)
  flowers:
    "bg-rose-500 border-rose-500 text-white shadow-[0_0_12px_rgba(244,63,94,0.4)]",
  // Drinks & Spirits → warm amber
  drinks:
    "bg-amber-600 border-amber-600 text-white shadow-[0_0_12px_rgba(217,119,6,0.4)]",
  // Perfumes → gold (brand secondary)
  perfumes:
    "bg-[#B8872A] border-[#B8872A] text-white shadow-[0_0_12px_rgba(184,135,42,0.4)]",
  // Everything else defaults to brand burgundy (applied in component)
};

/** Returns the active Tailwind classes for a given category slug. */
export function categoryActiveStyle(slug: string): string {
  return (
    CATEGORY_ACTIVE_STYLE[slug] ??
    "bg-brand border-brand text-white shadow-ribbon"
  );
}
