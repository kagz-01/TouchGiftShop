"use client";

import { useState, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  MapPin,
  Search,
  Crosshair,
  MessageCircle,
  CheckCircle2,
  Navigation,
  Loader2,
} from "lucide-react";
import {
  POPULAR_CHECKOUT_LOCATIONS,
  searchDeliveryLocations,
  type DeliveryZone,
} from "@/lib/delivery";
import { formatKsh } from "@/lib/utils";

const PinMap = dynamic(() => import("@/app/pin-drop/[orderId]/PinMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-stone-100 text-xs text-brand-muted">
      Loading interactive Nairobi map…
    </div>
  ),
});

export type DeliveryMode = "area" | "live_pin" | "recipient_pin";

export interface SavedCheckoutAddress {
  id: string;
  label: string;
  address_line1: string;
  city: string;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
}

interface MapPinPickerProps {
  mode: DeliveryMode;
  onModeChange: (mode: DeliveryMode) => void;
  landmark: string;
  deliveryLat: number | null;
  deliveryLng: number | null;
  deliveryZone: DeliveryZone | null;
  recipientPhone?: string;
  recipientName?: string;
  savedAddresses?: SavedCheckoutAddress[];
  selectedAddressId?: string | null;
  onSelectSavedAddress?: (addr: SavedCheckoutAddress) => void;
  onLocationChange: (
    landmarkText: string,
    lat?: number | null,
    lng?: number | null
  ) => void;
}

export default function MapPinPicker({
  mode,
  onModeChange,
  landmark,
  deliveryLat,
  deliveryLng,
  deliveryZone,
  recipientName,
  savedAddresses = [],
  selectedAddressId,
  onSelectSavedAddress,
  onLocationChange,
}: MapPinPickerProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [pinNote, setPinNote] = useState("");

  const suggestions = useMemo(() => {
    if (!showSuggestions && !landmark.trim()) return [];
    return searchDeliveryLocations(landmark, 6);
  }, [landmark, showSuggestions]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGpsError("GPS is not supported by your browser. Tap directly on the map below.");
      return;
    }
    setLocatingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        const { latitude, longitude } = pos.coords;
        onLocationChange(pinNote.trim(), latitude, longitude);
      },
      () => {
        setLocatingGps(false);
        setGpsError("Location access declined. You can tap anywhere on the map below to drop a pin.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const modes: Array<{
    id: DeliveryMode;
    label: string;
    sub: string;
    Icon: typeof Search;
  }> = [
    { id: "area", label: "Type Area / Town", sub: "Name or estate", Icon: Search },
    { id: "live_pin", label: "Drop Live Map Pin", sub: "Exact GPS rate", Icon: Navigation },
    {
      id: "recipient_pin",
      label: "Ask Recipient",
      sub: "WhatsApp pin-drop",
      Icon: MessageCircle,
    },
  ];

  return (
    <div className="space-y-4">
      {/* 3-Mode Location Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {modes.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onModeChange(m.id)}
              className={`flex items-center gap-2.5 p-3 rounded-2xl border-2 text-left transition-all ${
                active
                  ? "border-brand bg-brand/5 text-brand-deep shadow-sm"
                  : "border-black/8 bg-gray-50/70 hover:border-brand/30 text-brand-muted"
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  active ? "bg-brand text-white" : "bg-white border border-black/8 text-brand-muted"
                }`}
              >
                <m.Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className={`text-xs font-bold leading-tight ${active ? "text-brand-deep" : "text-brand-deep/80"}`}>
                  {m.label}
                </p>
                <p className="text-[11px] text-brand-muted truncate">{m.sub}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* MODE 1: Type Area / Landmark */}
      {mode === "area" && (
        <div className="space-y-3">
          {savedAddresses.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-brand-muted uppercase tracking-wider">
                Saved Addresses
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => onSelectSavedAddress?.(addr)}
                    className={`p-2.5 rounded-xl border-2 text-left transition-all ${
                      selectedAddressId === addr.id
                        ? "border-brand bg-brand/5"
                        : "border-black/8 hover:border-brand/25"
                    }`}
                  >
                    <p className="text-xs font-bold text-brand-deep">{addr.label}</p>
                    <p className="text-[11px] text-brand-muted truncate">
                      {addr.address_line1}, {addr.city}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="relative">
            <label
              htmlFor="co-landmark"
              className="text-xs font-semibold text-brand-muted uppercase tracking-wider block mb-1.5"
            >
              Delivery Area / Estate / Town
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-brand-muted/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="co-landmark"
                name="deliveryLandmark"
                placeholder="Type area or landmark (e.g. Westlands, Karen, Syokimau, Mombasa)"
                value={landmark}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                onChange={(e) => {
                  onLocationChange(e.target.value, null, null);
                  setShowSuggestions(true);
                }}
                className="w-full bg-gray-50 border border-black/8 rounded-xl pl-10 pr-4 py-3 text-sm text-brand-deep placeholder:text-brand-muted/50 focus:outline-none focus:border-brand focus:bg-white transition-all"
              />
            </div>

            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white border border-black/10 rounded-2xl shadow-xl z-20 overflow-hidden max-h-60 overflow-y-auto">
                {suggestions.map((loc) => (
                  <button
                    key={loc.label}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onLocationChange(loc.label, loc.lat, loc.lng);
                      setShowSuggestions(false);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-brand/5 flex items-center justify-between gap-2 border-b border-black/5 last:border-0 text-xs transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-brand-deep truncate">{loc.label}</p>
                      <p className="text-[11px] text-brand-muted">{loc.timeframe}</p>
                    </div>
                    <span className="shrink-0 font-bold text-brand-deep bg-brand/10 px-2 py-0.5 rounded-full">
                      {loc.fee === 0 ? "Free" : formatKsh(loc.fee)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick-pick Nairobi popular areas */}
          <div className="flex flex-wrap gap-1.5">
            {POPULAR_CHECKOUT_LOCATIONS.slice(0, 8).map((loc) => {
              const active =
                landmark.toLowerCase().trim() === loc.label.toLowerCase();
              return (
                <button
                  key={loc.label}
                  type="button"
                  onClick={() => onLocationChange(loc.label, loc.lat, loc.lng)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                    active
                      ? "bg-brand text-white border-brand"
                      : "bg-gray-50 text-brand-deep/80 border-black/8 hover:border-brand/40"
                  }`}
                >
                  {loc.label.replace(" / Viewpark Towers", "")} ·{" "}
                  {loc.fee === 0 ? "Free" : `KSh ${loc.fee}`}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MODE 2: Drop Live Map Pin */}
      {mode === "live_pin" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-brand-muted">
              Tap anywhere on the map or use your GPS to calculate the exact courier distance.
            </p>
            <button
              type="button"
              onClick={handleLocateMe}
              disabled={locatingGps}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand text-white text-xs font-bold hover:bg-brand-dark transition-colors disabled:opacity-50"
            >
              {locatingGps ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Crosshair className="w-3.5 h-3.5" />
              )}
              Use My Current GPS
            </button>
          </div>

          {gpsError && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              {gpsError}
            </p>
          )}

          <div className="w-full h-64 rounded-2xl overflow-hidden border border-black/10 relative z-0">
            <PinMap
              initialPosition={
                deliveryLat != null && deliveryLng != null
                  ? { lat: deliveryLat, lng: deliveryLng }
                  : null
              }
              onPinDrop={(lat, lng) => {
                onLocationChange(pinNote.trim(), lat, lng);
              }}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-brand-muted uppercase tracking-wider block mb-1">
              Building / Floor / Gate Note
            </label>
            <input
              type="text"
              value={landmark}
              onChange={(e) => {
                setPinNote(e.target.value);
                onLocationChange(e.target.value, deliveryLat, deliveryLng);
              }}
              placeholder="Resolved automatically from pin — add gate or apartment note if needed"
              className="w-full bg-gray-50 border border-black/8 rounded-xl px-3.5 py-2.5 text-sm text-brand-deep focus:outline-none focus:border-brand focus:bg-white"
            />
          </div>
        </div>
      )}

      {/* MODE 3: Recipient Pin-Drop via WhatsApp */}
      {mode === "recipient_pin" && (
        <div className="bg-brand/5 border border-brand/15 rounded-2xl p-4 flex items-start gap-3">
          <div className="w-9 h-9 bg-brand/10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
            <MapPin className="w-4 h-4 text-brand" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold text-brand-deep">
              WhatsApp Pin-Drop Link Sent After Payment
            </p>
            <p className="text-xs text-brand-muted leading-relaxed">
              {recipientName
                ? `${recipientName} will receive a private link on WhatsApp to drop their delivery pin — no price or sender spoilers.`
                : "Your recipient receives a private link on WhatsApp to drop their delivery pin — zero price or sender spoilers."}{" "}
              Base delivery fee is finalized upon pin-drop (<strong>KSh 0</strong> added to your checkout now).
            </p>
          </div>
        </div>
      )}

      {/* Live Zone & Distance Confirmation Card */}
      {mode !== "recipient_pin" && deliveryZone && (
        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-900 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {deliveryZone.name}
              {deliveryZone.distanceKm != null ? ` · ${deliveryZone.distanceKm} km` : ""}
              {deliveryLat != null && deliveryLng != null && mode === "live_pin"
                ? ` · Pin (${deliveryLat.toFixed(4)}, ${deliveryLng.toFixed(4)})`
                : ""}
            </span>
          </div>
          <div className="font-bold text-emerald-800 shrink-0">
            {deliveryZone.fee === 0 ? "CBD Free Delivery" : formatKsh(deliveryZone.fee)} ·{" "}
            <span className="font-normal text-emerald-700">{deliveryZone.timeframe}</span>
          </div>
        </div>
      )}
    </div>
  );
}
