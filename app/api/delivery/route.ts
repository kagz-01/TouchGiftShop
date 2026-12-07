import { NextResponse } from "next/server";
import { findNearestKnownArea, getDeliveryZone, searchDeliveryLocations } from "@/lib/delivery";

async function reverseGeocodeArea(lat: number, lng: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16`,
      {
        headers: {
          "User-Agent": "TouchGiftShop/1.0 (https://touchgiftshop.co.ke)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(2200),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data?.address || {};
    const primary = addr.road || addr.neighbourhood || addr.suburb || addr.quarter || addr.village;
    const secondary = addr.suburb || addr.city_district || addr.town || addr.city;
    const parts = [primary, secondary].filter(Boolean);
    const unique = Array.from(new Set(parts));
    return unique.length > 0 ? unique.join(", ") : null;
  } catch {
    return null;
  }
}

// GET /api/delivery?landmark=Karen&lat=-1.3&lng=36.7  OR  ?q=West
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q");
  if (query !== null) {
    return NextResponse.json({ suggestions: searchDeliveryLocations(query) });
  }

  const landmark = searchParams.get("landmark") ?? "";
  const latRaw = searchParams.get("lat");
  const lngRaw = searchParams.get("lng");
  const lat = latRaw !== null && latRaw !== "" ? Number(latRaw) : null;
  const lng = lngRaw !== null && lngRaw !== "" ? Number(lngRaw) : null;

  let resolvedPlace: string | null = null;
  if (lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng) && !landmark.trim()) {
    resolvedPlace = await reverseGeocodeArea(lat, lng);
    if (!resolvedPlace) {
      const nearest = findNearestKnownArea(lat, lng);
      if (nearest && nearest.distToAreaKm <= 5) {
        resolvedPlace = `Near ${nearest.label}`;
      }
    }
  }

  const zone = getDeliveryZone(resolvedPlace || landmark, lat, lng);

  return NextResponse.json({
    zone,
    resolvedPlace,
  });
}
