export interface ColorPresetOption {
  name: string;
  hex: string;
  aliases?: string[];
}

export const ADMIN_COLOR_PALETTE: readonly ColorPresetOption[] = [
  { name: "Black", hex: "#1A1A1E", aliases: ["obsidian", "jet black", "matte black"] },
  { name: "White", hex: "#FFFFFF", aliases: ["pure white", "ivory", "cream", "off white", "off-white"] },
  { name: "Grey", hex: "#71717A", aliases: ["gray", "slate", "charcoal", "ash", "smoke", "graphite"] },
  { name: "Silver", hex: "#C0C5CE", aliases: ["chrome", "steel", "stainless", "titanium"] },
  { name: "Gold", hex: "#D4A853", aliases: ["metallic gold", "champagne", "brass"] },
  { name: "Rose Gold", hex: "#D99B8C", aliases: ["rosegold", "copper"] },
  { name: "Navy Blue", hex: "#1E3A5F", aliases: ["navy", "midnight blue", "dark blue"] },
  { name: "Blue", hex: "#2563EB", aliases: ["royal blue", "cobalt"] },
  { name: "Light Blue", hex: "#60A5FA", aliases: ["sky blue", "baby blue"] },
  { name: "Cyan", hex: "#06B6D4", aliases: ["aqua", "turquoise", "teal"] },
  { name: "Forest Green", hex: "#1B4D3E", aliases: ["dark green", "hunter green", "emerald"] },
  { name: "Sage Green", hex: "#7D9B76", aliases: ["sage", "olive", "mint", "mint green"] },
  { name: "Green", hex: "#16A34A", aliases: ["lime", "lime green"] },
  { name: "Red", hex: "#DC2626", aliases: ["crimson", "scarlet", "ruby"] },
  { name: "Burgundy", hex: "#800020", aliases: ["maroon", "wine", "wine red", "berry", "oxblood"] },
  { name: "Pink", hex: "#EC4899", aliases: ["blush", "rose", "pastel pink", "magenta"] },
  { name: "Orange", hex: "#EA580C", aliases: ["ginger orange", "tangerine", "coral", "rust"] },
  { name: "Yellow", hex: "#EAB308", aliases: ["mustard", "amber", "lemon"] },
  { name: "Brown", hex: "#6B4226", aliases: ["chocolate", "coffee", "tan", "camel", "khaki", "beige", "nude", "kraft", "bamboo", "wood", "espresso"] },
];

const NAMED_HEX_LOOKUP: Record<string, string> = (() => {
  const map: Record<string, string> = {
    purple: "#7E22CE",
    lavender: "#A855F7",
    lilac: "#C084FC",
    violet: "#7C3AED",
    lime: "#84CC16",
    peach: "#FDBA74",
    bronze: "#B45309",
    teal: "#0D9488",
    maroon: "#7F1D1D",
    beige: "#D6C5B3",
    cream: "#F5F0E1",
    ivory: "#FFFDF5",
    khaki: "#BDB76B",
    tan: "#C69C6D",
    coral: "#FB7185",
  };
  for (const preset of ADMIN_COLOR_PALETTE) {
    map[preset.name.toLowerCase()] = preset.hex;
    for (const alias of preset.aliases ?? []) {
      map[alias.toLowerCase()] = preset.hex;
    }
  }
  return map;
})();

function normalizeToken(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Resolves a human color label (including multi-word colors like "Sage green",
 * "Ginger Orange ", "Navy Blue", or split two-tone labels like "BLUE AND GREEN")
 * into one or two CSS hex colors.
 */
export function resolveColorHexes(name?: string | null, explicitHex?: string | null): string[] {
  if (explicitHex && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(explicitHex.trim())) {
    return [explicitHex.trim()];
  }
  const clean = normalizeToken(name || "");
  if (!clean) return ["#E5E7EB"];

  // Exact match
  if (NAMED_HEX_LOOKUP[clean]) {
    return [NAMED_HEX_LOOKUP[clean]];
  }

  // Two-tone split: "BLUE AND GREEN", "RED/BLACK", "ORANGE & GREY", "GOLD + BLACK"
  const parts = clean
    .split(/\s+(?:and|with)\s+|\s*[\/&+]\s*/i)
    .map((p) => normalizeToken(p))
    .filter(Boolean);

  if (parts.length >= 2) {
    const resolved = parts
      .slice(0, 2)
      .map((part) => resolveSingleColorHex(part))
      .filter((c): c is string => Boolean(c));
    if (resolved.length >= 2) return resolved;
    if (resolved.length === 1) return resolved;
  }

  const single = resolveSingleColorHex(clean);
  if (single) return [single];

  return ["#9CA3AF"];
}

function resolveSingleColorHex(token: string): string | null {
  if (NAMED_HEX_LOOKUP[token]) return NAMED_HEX_LOOKUP[token];
  // Partial lookup from longest key first so "navy blue" wins over "blue"
  const keys = Object.keys(NAMED_HEX_LOOKUP).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    if (token.includes(k)) return NAMED_HEX_LOOKUP[k];
  }
  return null;
}

/**
 * Returns a valid CSS `background` string for swatch dots/pills across the entire site.
 * Two-tone labels render as crisp 50/50 split swatches; single colors render solid hex.
 */
export function resolveColorCss(name?: string | null, explicitHex?: string | null): string {
  const hexes = resolveColorHexes(name, explicitHex);
  if (hexes.length >= 2) {
    return `linear-gradient(135deg, ${hexes[0]} 50%, ${hexes[1]} 50%)`;
  }
  return hexes[0];
}

export function extractColorsFromText(text: string): ColorPresetOption[] {
  const haystack = ` ${text.toLowerCase()} `;
  const found: ColorPresetOption[] = [];
  const seen = new Set<string>();

  for (const preset of ADMIN_COLOR_PALETTE) {
    const candidates = [preset.name.toLowerCase(), ...(preset.aliases ?? [])];
    for (const c of candidates) {
      const escaped = c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`\\b${escaped}\\b`, "i").test(haystack)) {
        if (!seen.has(preset.name)) {
          seen.add(preset.name);
          found.push(preset);
        }
        break;
      }
    }
  }
  return found;
}

function rgbDistSq(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr + dg * dg + db * db;
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Client-side automatic image pixel sampler: inspects an image URL via an offscreen
 * canvas and detects the top distinct catalog colors present in the product photo.
 */
export async function detectColorsFromImageUrl(
  imageUrl: string,
  maxColors = 4
): Promise<ColorPresetOption[]> {
  if (typeof window === "undefined" || !imageUrl) return [];

  const loadBitmap = async (): Promise<HTMLImageElement> => {
    // Same-origin or CORS-enabled fetch first to avoid tainted canvas
    try {
      const res = await fetch(imageUrl, { mode: "cors" });
      if (res.ok) {
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        return await new Promise((resolve, reject) => {
          const img = new window.Image();
          img.onload = () => {
            URL.revokeObjectURL(objUrl);
            resolve(img);
          };
          img.onerror = (err) => {
            URL.revokeObjectURL(objUrl);
            reject(err);
          };
          img.src = objUrl;
        });
      }
    } catch {
      // Fall back to direct image load with crossOrigin
    }

    return await new Promise((resolve, reject) => {
      const img = new window.Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = imageUrl;
    });
  };

  try {
    const img = await loadBitmap();
    const size = 48;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return [];
    ctx.drawImage(img, 0, 0, size, size);

    const { data } = ctx.getImageData(0, 0, size, size);
    const counts = new Map<string, { preset: ColorPresetOption; count: number }>();

    const paletteWithRgb = ADMIN_COLOR_PALETTE.map((p) => ({
      preset: p,
      rgb: hexToRgbTuple(p.hex),
    }));

    // Ignore studio background edges: focus on inner 80% & skip pure studio white/off-white highlights
    for (let y = 4; y < size - 4; y++) {
      for (let x = 4; x < size - 4; x++) {
        const i = (y * size + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];
        if (a < 180) continue;

        // Skip bright studio backdrop pixels (near-white low saturation)
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        if (maxC > 235 && maxC - minC < 18) continue;

        let best = paletteWithRgb[0];
        let bestDist = Infinity;
        for (const candidate of paletteWithRgb) {
          const d = rgbDistSq([r, g, b], candidate.rgb);
          if (d < bestDist) {
            bestDist = d;
            best = candidate;
          }
        }

        const key = best.preset.name;
        const prev = counts.get(key);
        counts.set(key, { preset: best.preset, count: (prev?.count ?? 0) + 1 });
      }
    }

    const totalHits = Array.from(counts.values()).reduce((s, v) => s + v.count, 0);
    if (totalHits === 0) return [];

    return Array.from(counts.values())
      .filter((item) => item.count / totalHits >= 0.08)
      .sort((a, b) => b.count - a.count)
      .slice(0, maxColors)
      .map((item) => item.preset);
  } catch {
    return [];
  }
}

export function isLikelyPersonalizable(name: string, description = "", tags: string[] = []): boolean {
  const haystack = `${name} ${description} ${tags.join(" ")}`.toLowerCase();
  return /custom|personali|engrav|monogram|bespoke|print|logo|notebook|diary|journal|tumbler|flask|mug|bottle|trophy|award|plaque|powerbank|speaker|bag|tote|pen\b/.test(
    haystack
  );
}
