// Delivery fee calculation — transparent distance-based pricing from Viewpark Towers, CBD Nairobi.

export interface DeliveryZone {
  name: string;
  fee: number;
  timeframe: string;
  distanceKm?: number;
  estimated?: boolean;
  matchedArea?: string;
}

export interface KnownLocation {
  label: string;
  keywords: string[];
  lat: number;
  lng: number;
  fee: number;
  timeframe: string;
  isUpcountry?: boolean;
}

// ── Shop location: Viewpark Towers, Utalii Street, Nairobi ──
export const SHOP_LOCATION = {
  lat: -1.2864,
  lng: 36.8172,
  name: "Viewpark Towers, Utalii Street, Nairobi",
} as const;

// ── Haversine distance between two coordinates (km) ──
export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── Fair transparent distance-based Nairobi Metro fee tiers ──
export function calculateFeeByDistance(distanceKm: number): number {
  if (distanceKm <= 0.8) return 0;    // Same building / CBD walk — Free
  if (distanceKm <= 2.2) return 100;  // Parklands, Ngara, Upper Hill
  if (distanceKm <= 5.5) return 150;  // Westlands, Kilimani, Kileleshwa, South B
  if (distanceKm <= 9.5) return 250;  // Lavington, Gigiri, Muthaiga, Lang'ata, South C, Donholm
  if (distanceKm <= 15)  return 350;  // Karen, Kasarani, Roysambu, Ruaka, Kiambu, Embakasi
  if (distanceKm <= 26)  return 450;  // Syokimau, Ongata Rongai, Utawala, Ngong, Ruiru, Kitengela
  if (distanceKm <= 42)  return 550;  // Juja, Limuru, Athi River, Thika
  return 650;                         // Extended inter-county dispatch
}

// ── Upcountry flat rates (long-haul courier partners) ──
export const UPCOUNTRY_RATES: Record<string, { label: string; fee: number; timeframe: string; lat: number; lng: number }> = {
  thika:     { label: "Thika",     fee: 400, timeframe: "Same-day / Next business day", lat: -1.0332, lng: 37.0693 },
  machakos:  { label: "Machakos",  fee: 400, timeframe: "Next business day",            lat: -1.5177, lng: 37.2634 },
  naivasha:  { label: "Naivasha",  fee: 450, timeframe: "1–2 business days",            lat: -0.7172, lng: 36.4310 },
  nakuru:    { label: "Nakuru",    fee: 500, timeframe: "1–2 business days",            lat: -0.3031, lng: 36.0800 },
  nyeri:     { label: "Nyeri",     fee: 500, timeframe: "1–2 business days",            lat: -0.4197, lng: 36.9553 },
  nanyuki:   { label: "Nanyuki",   fee: 550, timeframe: "1–2 business days",            lat: 0.0167,  lng: 37.0667 },
  meru:      { label: "Meru",      fee: 550, timeframe: "2–3 business days",            lat: 0.0463,  lng: 37.6559 },
  mombasa:   { label: "Mombasa",   fee: 600, timeframe: "2–3 business days",            lat: -4.0435, lng: 39.6682 },
  kisumu:    { label: "Kisumu",    fee: 600, timeframe: "2–3 business days",            lat: -0.0917, lng: 34.7680 },
  eldoret:   { label: "Eldoret",   fee: 600, timeframe: "2–3 business days",            lat: 0.5143,  lng: 35.2698 },
  kisii:     { label: "Kisii",     fee: 650, timeframe: "2–3 business days",            lat: -0.6817, lng: 34.7667 },
  kakamega:  { label: "Kakamega",  fee: 650, timeframe: "2–3 business days",            lat: 0.2827,  lng: 34.7519 },
  malindi:   { label: "Malindi",   fee: 700, timeframe: "2–3 business days",            lat: -3.2192, lng: 40.1169 },
  diani:     { label: "Diani",     fee: 700, timeframe: "2–3 business days",            lat: -4.2798, lng: 39.5947 },
  kitale:    { label: "Kitale",    fee: 700, timeframe: "3–4 business days",            lat: 1.0157,  lng: 35.0062 },
  garissa:   { label: "Garissa",   fee: 700, timeframe: "3–4 business days",            lat: -0.4532, lng: 39.6460 },
  nanyuki_town: { label: "Nanyuki", fee: 550, timeframe: "1–2 business days",          lat: 0.0167,  lng: 37.0667 },
  lamu:      { label: "Lamu",      fee: 850, timeframe: "4–5 business days",            lat: -2.2696, lng: 40.9006 },
  lodwar:    { label: "Lodwar",    fee: 900, timeframe: "4–5 business days",            lat: 3.1191,  lng: 35.5973 },
  marsabit:  { label: "Marsabit",  fee: 900, timeframe: "4–5 business days",            lat: 2.3284,  lng: 37.9899 },
  wajir:     { label: "Wajir",     fee: 900, timeframe: "4–5 business days",            lat: 1.7471,  lng: 40.0573 },
};

// ── Comprehensive Nairobi neighborhoods & coordinates ──
const NAIROBI_AREAS: Array<{
  label: string;
  keywords: string[];
  lat: number;
  lng: number;
}> = [
  { label: "Nairobi CBD / Viewpark Towers", keywords: ["viewpark", "park towers", "utalii", "cbd", "downtown", "moi avenue", "kenyatta avenue", "archives", "uhuru park", "nyayo house", "kicc", "railway"], lat: -1.2864, lng: 36.8172 },
  { label: "Ngara",                         keywords: ["ngara"],                                                      lat: -1.2755, lng: 36.8260 },
  { label: "Upper Hill",                    keywords: ["upper hill", "upperhill", "community", "elgon"],              lat: -1.2980, lng: 36.8140 },
  { label: "Parklands",                     keywords: ["parklands", "highridge", "limuru road"],                    lat: -1.2634, lng: 36.8144 },
  { label: "Pangani",                       keywords: ["pangani", "muthaiga north"],                                lat: -1.2683, lng: 36.8390 },
  { label: "Eastleigh",                     keywords: ["eastleigh"],                                                  lat: -1.2725, lng: 36.8510 },
  { label: "Westlands",                     keywords: ["westlands", "sarit", "westgate", "general mathenge", "waiyaki way", "riverside", "chiromo"], lat: -1.2673, lng: 36.8070 },
  { label: "Kilimani",                      keywords: ["kilimani", "yaya", "argwings kodhek", "hurlingham", "wood avenue"], lat: -1.2921, lng: 36.7878 },
  { label: "Kileleshwa",                    keywords: ["kileleshwa", "ole dume", "otlo", "mandera road"],           lat: -1.2818, lng: 36.7834 },
  { label: "Lavington",                     keywords: ["lavington", "james gichuru", "valley arcade", "gitanga"],     lat: -1.2797, lng: 36.7689 },
  { label: "Spring Valley / Lower Kabete",  keywords: ["spring valley", "lower kabete", "peponi"],                  lat: -1.2498, lng: 36.7850 },
  { label: "Loresho / Kangemi",             keywords: ["loresho", "kangemi", "mountain view"],                      lat: -1.2580, lng: 36.7530 },
  { label: "South B",                       keywords: ["south b", "south-b", "capital centre"],                     lat: -1.3105, lng: 36.8350 },
  { label: "South C",                       keywords: ["south c", "south-c", "bellevue", "nextgen"],                lat: -1.3198, lng: 36.8270 },
  { label: "Madaraka / Nairobi West",       keywords: ["madaraka", "nairobi west", "strathmore"],                   lat: -1.3095, lng: 36.8145 },
  { label: "Muthaiga",                      keywords: ["muthaiga"],                                                   lat: -1.2512, lng: 36.8395 },
  { label: "Gigiri / Rosslyn",              keywords: ["gigiri", "village market", "un avenue", "rosslyn", "two rivers"], lat: -1.2317, lng: 36.8053 },
  { label: "Runda",                         keywords: ["runda"],                                                      lat: -1.2130, lng: 36.8190 },
  { label: "Lang'ata",                      keywords: ["langata", "lang'ata", "carnivore", "galleria", "wilson"],     lat: -1.3450, lng: 36.7740 },
  { label: "Karen",                         keywords: ["karen", "hub", "hardy", "bogani"],                          lat: -1.3190, lng: 36.7120 },
  { label: "Kawangware / Dagoretti",        keywords: ["kawangware", "dagoretti", "riruta", "junction mall"],       lat: -1.2870, lng: 36.7430 },
  { label: "Buruburu",                      keywords: ["buruburu", "buru buru"],                                    lat: -1.2843, lng: 36.8808 },
  { label: "Donholm",                       keywords: ["donholm", "greenspan"],                                     lat: -1.2980, lng: 36.8860 },
  { label: "Umoja / Tena",                  keywords: ["umoja", "tena"],                                              lat: -1.2820, lng: 36.8935 },
  { label: "Kasarani / TRM / Roysambu",     keywords: ["kasarani", "roysambu", "trm", "thika road mall", "mwiki", "mirema", "zimmerman"], lat: -1.2210, lng: 36.8905 },
  { label: "Garden City / Thome",           keywords: ["garden city", "thome", "marurui"],                          lat: -1.2280, lng: 36.8780 },
  { label: "Kahawa Sukari / Kahawa West",   keywords: ["kahawa", "sukari", "wendani", "kenyatta university"],       lat: -1.1920, lng: 36.9250 },
  { label: "Ruaka",                         keywords: ["ruaka", "limuru rd"],                                       lat: -1.2090, lng: 36.7830 },
  { label: "Kiambu Town",                   keywords: ["kiambu"],                                                     lat: -1.1714, lng: 36.8356 },
  { label: "Embakasi / Fedha / Tassia",     keywords: ["embakasi", "fedha", "tassia", "nyayo estate", "pipeline"],  lat: -1.3130, lng: 36.8965 },
  { label: "Imara Daima",                   keywords: ["imara daima", "imara"],                                     lat: -1.3250, lng: 36.8830 },
  { label: "Utawala",                       keywords: ["utawala", "mihango"],                                       lat: -1.2810, lng: 36.9590 },
  { label: "Syokimau / Mlolongo",           keywords: ["syokimau", "mlolongo", "gateway mall", "sgr"],              lat: -1.3620, lng: 36.9350 },
  { label: "Ongata Rongai",                 keywords: ["rongai", "ongata", "maasai mall"],                          lat: -1.3960, lng: 36.7590 },
  { label: "Ngong Town",                    keywords: ["ngong"],                                                      lat: -1.3536, lng: 36.6565 },
  { label: "Kikuyu",                        keywords: ["kikuyu", "regen"],                                            lat: -1.2462, lng: 36.6629 },
  { label: "Ruiru",                         keywords: ["ruiru", "tatu city", "spur mall"],                          lat: -1.1486, lng: 36.9606 },
  { label: "Juja",                          keywords: ["juja", "jkuat"],                                              lat: -1.1025, lng: 37.0144 },
  { label: "Kitengela",                     keywords: ["kitengela"],                                                  lat: -1.4744, lng: 36.9616 },
  { label: "Athi River",                    keywords: ["athi river", "daystar"],                                    lat: -1.4563, lng: 36.9783 },
  { label: "Limuru / Tigoni",               keywords: ["limuru", "tigoni"],                                           lat: -1.1066, lng: 36.6430 },
];

/** Quick-pick locations shown directly inside checkout for zero-friction selection */
export const POPULAR_CHECKOUT_LOCATIONS: KnownLocation[] = [
  "Westlands",
  "Kilimani",
  "Kileleshwa",
  "Lavington",
  "Nairobi CBD / Viewpark Towers",
  "Karen",
  "South C",
  "Gigiri / Rosslyn",
  "Kasarani / TRM / Roysambu",
  "Ruaka",
  "Syokimau / Mlolongo",
  "Ongata Rongai",
  "Kitengela",
]
  .map((name) => NAIROBI_AREAS.find((a) => a.label === name))
  .filter((a): a is NonNullable<typeof a> => Boolean(a))
  .map((a) => {
    const dist = Math.round(haversineDistance(SHOP_LOCATION.lat, SHOP_LOCATION.lng, a.lat, a.lng) * 10) / 10;
    return {
      label: a.label,
      keywords: a.keywords,
      lat: a.lat,
      lng: a.lng,
      fee: calculateFeeByDistance(dist),
      timeframe: dist <= 10 ? "Same-day (Nairobi Metro)" : "Same-day or Next-day",
    };
  });

/** Returns searchable matches across both Nairobi Metro areas and Upcountry towns */
export function searchDeliveryLocations(query: string, limit = 7): KnownLocation[] {
  const q = query.toLowerCase().trim();
  if (!q) return POPULAR_CHECKOUT_LOCATIONS.slice(0, limit);

  const nairobiMatches: KnownLocation[] = NAIROBI_AREAS.filter(
    (a) => a.label.toLowerCase().includes(q) || a.keywords.some((k) => k.includes(q) || q.includes(k))
  ).map((a) => {
    const dist = Math.round(haversineDistance(SHOP_LOCATION.lat, SHOP_LOCATION.lng, a.lat, a.lng) * 10) / 10;
    return {
      label: a.label,
      keywords: a.keywords,
      lat: a.lat,
      lng: a.lng,
      fee: calculateFeeByDistance(dist),
      timeframe: dist <= 10 ? "Same-day (Nairobi Metro)" : "Same-day or Next-day",
    };
  });

  const upcountryMatches: KnownLocation[] = Object.entries(UPCOUNTRY_RATES)
    .filter(([key, val]) => key.includes(q) || val.label.toLowerCase().includes(q))
    .map(([key, val]) => ({
      label: `${val.label} (Upcountry Courier)`,
      keywords: [key],
      lat: val.lat,
      lng: val.lng,
      fee: val.fee,
      timeframe: val.timeframe,
      isUpcountry: true,
    }));

  const seen = new Set<string>();
  return [...nairobiMatches, ...upcountryMatches]
    .filter((item) => {
      if (seen.has(item.label)) return false;
      seen.add(item.label);
      return true;
    })
    .slice(0, limit);
}

/** Finds nearest known Nairobi area for a raw lat/lng pin */
export function findNearestKnownArea(lat: number, lng: number): { label: string; distToAreaKm: number } | null {
  let best: { label: string; distToAreaKm: number } | null = null;
  for (const area of NAIROBI_AREAS) {
    const d = haversineDistance(lat, lng, area.lat, area.lng);
    if (!best || d < best.distToAreaKm) {
      best = { label: area.label, distToAreaKm: d };
    }
  }
  return best;
}

// ── Calculate transparent zone & fee from typed name OR exact coordinates ──
export function getDeliveryZone(
  landmark: string,
  lat?: number | null,
  lng?: number | null
): DeliveryZone {
  const lower = landmark.toLowerCase().trim();

  // ── 1. Exact coordinates provided (Live GPS Pin or Selected Area with coords) ──
  if (lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)) {
    const distKm = Math.round(
      haversineDistance(SHOP_LOCATION.lat, SHOP_LOCATION.lng, lat, lng) * 10
    ) / 10;

    // Outside Nairobi Metro (> 42 km): match upcountry towns or intercity distance rate
    if (distKm > 42) {
      for (const [key, rate] of Object.entries(UPCOUNTRY_RATES)) {
        if (lower.includes(key) || haversineDistance(lat, lng, rate.lat, rate.lng) <= 25) {
          return {
            name: `Upcountry (${rate.label})`,
            fee: rate.fee,
            timeframe: rate.timeframe,
            distanceKm: distKm,
            matchedArea: rate.label,
          };
        }
      }
      const longHaulFee = distKm > 250 ? 750 : 600;
      return {
        name: "Upcountry Courier",
        fee: longHaulFee,
        timeframe: "1–3 business days",
        distanceKm: distKm,
      };
    }

    const nearest = findNearestKnownArea(lat, lng);
    const fee = calculateFeeByDistance(distKm);
    const zoneLabel =
      distKm <= 0.8
        ? "CBD / Viewpark Walk"
        : distKm <= 6
        ? "Nairobi Core"
        : distKm <= 15
        ? "Nairobi Suburbs"
        : "Greater Nairobi Metro";

    return {
      name: nearest && nearest.distToAreaKm <= 4 ? `${nearest.label} (${zoneLabel})` : zoneLabel,
      fee,
      timeframe: distKm <= 10 ? "Same-day delivery eligible" : "Same-day or Next-day",
      distanceKm: distKm,
      matchedArea: nearest?.label,
    };
  }

  // ── 2. Typed name without coordinates: check upcountry towns first ──
  for (const [town, rate] of Object.entries(UPCOUNTRY_RATES)) {
    if (lower.includes(town)) {
      return {
        name: `Upcountry (${rate.label})`,
        fee: rate.fee,
        timeframe: rate.timeframe,
        matchedArea: rate.label,
      };
    }
  }

  // ── 3. Match known Nairobi neighborhoods & compute real shop distance ──
  for (const area of NAIROBI_AREAS) {
    if (
      lower.includes(area.label.toLowerCase()) ||
      area.keywords.some((kw) => lower.includes(kw))
    ) {
      const distKm = Math.round(
        haversineDistance(SHOP_LOCATION.lat, SHOP_LOCATION.lng, area.lat, area.lng) * 10
      ) / 10;
      const fee = calculateFeeByDistance(distKm);
      return {
        name: area.label,
        fee,
        timeframe: distKm <= 10 ? "Same-day delivery eligible" : "Same-day or Next-day",
        distanceKm: distKm,
        matchedArea: area.label,
      };
    }
  }

  // ── 4. Unrecognized landmark fallback: clearly marked as Estimated ──
  return {
    name: "Nairobi Standard (Estimated — drop live pin for exact km rate)",
    fee: 250,
    timeframe: "Same-day or Next-day",
    estimated: true,
  };
}
