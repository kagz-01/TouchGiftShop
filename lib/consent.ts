export type ConsentStatus = "unset" | "accepted" | "necessary";

export interface VisitorGpsCoords {
  lat: number;
  lng: number;
  accuracy?: number;
  capturedAt: string;
}

export interface VisitorConsentState {
  status: ConsentStatus;
  gps?: VisitorGpsCoords;
  updatedAt: string;
}

const CONSENT_STORAGE_KEY = "tg_consent_v1";
export const CONSENT_EVENT_NAME = "tg:consent-changed";

const DEFAULT_STATE: VisitorConsentState = {
  status: "unset",
  updatedAt: "",
};

export function getSavedConsent(): VisitorConsentState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<VisitorConsentState>;
    if (parsed.status !== "accepted" && parsed.status !== "necessary") {
      return DEFAULT_STATE;
    }
    return {
      status: parsed.status,
      gps: parsed.gps,
      updatedAt: parsed.updatedAt || "",
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveConsentDecision(
  status: Exclude<ConsentStatus, "unset">,
  gps?: VisitorGpsCoords
): VisitorConsentState {
  const next: VisitorConsentState = {
    status,
    ...(gps ? { gps } : {}),
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(CONSENT_EVENT_NAME, { detail: next }));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function hasAnalyticsConsent(consentRequired = true): boolean {
  if (typeof window === "undefined") return false;
  if (!consentRequired) return true;
  return getSavedConsent().status === "accepted";
}

/**
 * Prompts the browser geolocation API on explicit user gesture and returns
 * rounded ~1km coordinates for Kenyan delivery zone & regional analytics.
 */
export function requestVisitorGps(): Promise<VisitorGpsCoords | null> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          // Round to 3 decimal places (~110m) — sufficient for neighborhood without leaking exact house pin
          lat: Number(pos.coords.latitude.toFixed(3)),
          lng: Number(pos.coords.longitude.toFixed(3)),
          accuracy: Math.round(pos.coords.accuracy),
          capturedAt: new Date().toISOString(),
        });
      },
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
    );
  });
}
