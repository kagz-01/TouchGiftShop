import type { GiftCardStyle } from "@/components/gift-cards/GiftCardPreview";

export interface CardColorPreset {
  key: string;
  label: string;
  bg: string;
  accent: string;
  textPrimary: string;
}

export const CARD_COLOR_PRESETS: readonly CardColorPreset[] = [
  { key: "berry", label: "Berry Silk", bg: "#9B1B5A", accent: "#E2BD66", textPrimary: "#FFF3EA" },
  { key: "blush", label: "Rose Ivory", bg: "#E7B4C4", accent: "#7C1447", textPrimary: "#3B0920" },
  { key: "forest", label: "Forest Gold", bg: "#1B4D3E", accent: "#E6C86A", textPrimary: "#FFF8F0" },
  { key: "midnight", label: "Midnight Ink", bg: "#151D33", accent: "#D4A853", textPrimary: "#FFF7EC" },
  { key: "terracotta", label: "Sunset Amber", bg: "#B44214", accent: "#FDE68A", textPrimary: "#FFFDF9" },
  { key: "cocoa", label: "Espresso", bg: "#3F2A1D", accent: "#E0B980", textPrimary: "#FFF5EB" },
  { key: "champagne", label: "Champagne", bg: "#EAE0D0", accent: "#9B1B5A", textPrimary: "#2D0A1B" },
  { key: "obsidian", label: "Obsidian", bg: "#1A0A10", accent: "#E2BD66", textPrimary: "#FFF8F2" },
] as const;

export const STUDIO_SWATCHES = [
  { name: "Obsidian", value: "#1A000A" },
  { name: "Pure White", value: "#FFFFFF" },
  { name: "Warm Ivory", value: "#FFF3EA" },
  { name: "Brand Burgundy", value: "#9B1B5A" },
  { name: "Deep Crimson", value: "#7C1447" },
  { name: "Metallic Gold", value: "#D4A853" },
  { name: "Champagne Gold", value: "#E2BD66" },
  { name: "Soft Blush", value: "#E7B4C4" },
  { name: "Slate Silver", value: "#71717A" },
  { name: "Deep Navy", value: "#151D33" },
  { name: "Forest Green", value: "#1B4D3E" },
  { name: "Warm Amber", value: "#D97706" },
] as const;

export const CARD_FONTS = [
  { key: "playfair", label: "Playfair Serif", css: "var(--font-playfair), Georgia, serif", sample: "Elegance" },
  { key: "cormorant", label: "Editorial Italic", css: "'Cormorant Garamond', Georgia, serif", sample: "Timeless" },
  { key: "cinzel", label: "Classic Roman", css: "'Cinzel', Georgia, serif", sample: "LUXURY" },
  { key: "inter", label: "Modern Sans", css: "'Inter', system-ui, sans-serif", sample: "Crisp" },
  { key: "script", label: "Signature Script", css: "'Dancing Script', Georgia, cursive", sample: "Bespoke" },
] as const;

const clampChannel = (n: number) => Math.max(0, Math.min(255, Math.round(n)));

export function normalizeHex(input?: string | null, fallback = "#9B1B5A"): string {
  if (!input || typeof input !== "string") return fallback;
  const raw = input.trim();
  const match = raw.match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (!match) return fallback;
  let hex = match[1];
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  }
  return `#${hex.toUpperCase()}`;
}

export function isHexColor(value?: string | null): boolean {
  return Boolean(value && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim()));
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeHex(hex).slice(1);
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(rgb: [number, number, number]): string {
  return (
    "#" +
    rgb
      .map((c) => clampChannel(c).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export function mixHex(hex: string, target: [number, number, number], amount: number): string {
  const a = hexToRgb(hex);
  return rgbToHex([
    a[0] + (target[0] - a[0]) * amount,
    a[1] + (target[1] - a[1]) * amount,
    a[2] + (target[2] - a[2]) * amount,
  ]);
}

export function shadeCardGradient(hex: string): string {
  const safe = normalizeHex(hex);
  return `linear-gradient(135deg, ${mixHex(safe, [255, 255, 255], 0.16)} 0%, ${safe} 46%, ${mixHex(safe, [0, 0, 0], 0.36)} 100%)`;
}

export function isDarkHex(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.42;
}

export function recommendedTextForBg(bgHex: string): string {
  return isDarkHex(bgHex) ? "#FFF3EA" : "#2D0A1B";
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const [r0, g0, b0] = hexToRgb(hex);
  const r = r0 / 255;
  const g = g0 / 255;
  const b = b0 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hNorm = ((h % 360) + 360) % 360;
  const sNorm = Math.max(0, Math.min(100, s)) / 100;
  const lNorm = Math.max(0, Math.min(100, l)) / 100;

  const k = (n: number) => (n + hNorm / 30) % 12;
  const a = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n: number) =>
    lNorm - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));

  return rgbToHex([
    Math.round(255 * f(0)),
    Math.round(255 * f(8)),
    Math.round(255 * f(4)),
  ]);
}

export function resolveFontCss(fontKeyOrCss?: string): string {
  if (!fontKeyOrCss) return CARD_FONTS[0].css;
  const match = CARD_FONTS.find((f) => f.key === fontKeyOrCss || f.css === fontKeyOrCss);
  return match ? match.css : CARD_FONTS[0].css;
}

export function buildCardStyle(params: {
  bg: string;
  accent: string;
  textPrimary?: string;
  font?: string;
  theme?: string;
}): GiftCardStyle {
  const safeBg = normalizeHex(params.bg, "#9B1B5A");
  const safeAccent = normalizeHex(params.accent, "#E2BD66");
  const safeText = normalizeHex(params.textPrimary, recommendedTextForBg(safeBg));
  const dark = isDarkHex(safeBg);

  return {
    theme: params.theme || "custom",
    bg: shadeCardGradient(safeBg),
    bgcolor: safeBg,
    accent: safeAccent,
    textPrimary: safeText,
    textSecondary: dark ? safeAccent : mixHex(safeAccent, [0, 0, 0], 0.22),
    font: params.font || "playfair",
  };
}

/**
 * Normalizes a persisted DB style object (where `bg` may be a flat `#hex`)
 * so GiftCardPreview always receives a valid CSS gradient background-image.
 */
export function resolvePreviewStyle(style?: GiftCardStyle | null): GiftCardStyle {
  if (!style) {
    return buildCardStyle({
      theme: "berry",
      bg: "#9B1B5A",
      accent: "#E2BD66",
      textPrimary: "#FFF3EA",
      font: "playfair",
    });
  }

  const rawBg = style.bg || style.bgcolor;
  if (rawBg && isHexColor(rawBg)) {
    return buildCardStyle({
      theme: style.theme,
      bg: rawBg,
      accent: style.accent || "#E2BD66",
      textPrimary: style.textPrimary,
      font: style.font,
    });
  }

  return {
    ...style,
    textPrimary: style.textPrimary || "#FFF3EA",
    textSecondary: style.textSecondary || style.accent || "#E2BD66",
    accent: style.accent || "#E2BD66",
    font: style.font || "playfair",
  };
}
