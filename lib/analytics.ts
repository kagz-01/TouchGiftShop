import { getSavedConsent } from "@/lib/consent";

export type AnalyticsEventType =
  | "page_view"
  | "product_view"
  | "clickback"
  | "cart_add"
  | "checkout_start"
  | "search";

export type AnalyticsTargetType =
  | "whatsapp"
  | "category"
  | "product"
  | "banner"
  | "cta"
  | "nav"
  | "external"
  | "search"
  | "consent"
  | "checkout_complete";

export interface TrackEventInput {
  event_type: AnalyticsEventType;
  path?: string;
  target_type?: AnalyticsTargetType;
  target_id?: string;
  label?: string;
  metadata?: Record<string, unknown>;
  /** When false, skip consent check only for disabled-banner CMS configurations. */
  requireConsent?: boolean;
}

const SESSION_KEY = "tg_analytics_sid";

function getSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    let sid = window.sessionStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return "anon";
  }
}

function getDeviceType(): "mobile" | "tablet" | "desktop" {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth;
  if (w < 768) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

function getUtmParams(): { utm_source?: string; utm_medium?: string; utm_campaign?: string } {
  if (typeof window === "undefined") return {};
  try {
    const sp = new URLSearchParams(window.location.search);
    return {
      utm_source: sp.get("utm_source") || undefined,
      utm_medium: sp.get("utm_medium") || undefined,
      utm_campaign: sp.get("utm_campaign") || undefined,
    };
  } catch {
    return {};
  }
}

/**
 * Sends a non-blocking telemetry event via `sendBeacon` (falling back to
 * `fetch(..., { keepalive: true })`). Respects storefront visitor consent.
 */
export function trackEvent(input: TrackEventInput): void {
  if (typeof window === "undefined") return;
  const currentPath = input.path || window.location.pathname;
  if (currentPath.startsWith("/admin")) return;

  const consent = getSavedConsent();
  const requireConsent = input.requireConsent ?? true;
  if (requireConsent && consent.status !== "accepted") {
    return;
  }

  const payload = JSON.stringify({
    session_id: getSessionId(),
    event_type: input.event_type,
    path: currentPath.slice(0, 300),
    referrer: document.referrer ? document.referrer.slice(0, 400) : undefined,
    ...getUtmParams(),
    target_type: input.target_type,
    target_id: input.target_id?.slice(0, 120),
    label: input.label?.slice(0, 160),
    device: getDeviceType(),
    consent_granted: consent.status === "accepted",
    gps: consent.status === "accepted" && consent.gps ? consent.gps : undefined,
    metadata: input.metadata ?? {},
  });

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([payload], { type: "application/json" });
      if (navigator.sendBeacon("/api/analytics/collect", blob)) return;
    }
    void fetch("/api/analytics/collect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    });
  } catch {
    // Telemetry should never disrupt user interactions
  }
}
