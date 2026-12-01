"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { trackEvent, type AnalyticsTargetType } from "@/lib/analytics";
import { CONSENT_EVENT_NAME, hasAnalyticsConsent } from "@/lib/consent";
import { useSiteConfig } from "@/components/layout/useSiteConfig";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Global non-blocking telemetry observer:
 * - Respects storefront consent banner before sending Geo-IP telemetry or loading GA4
 * - Tracks unique page views on route/query transitions
 * - Detects product detail views, search queries, checkout starts & completions
 * - Captures clickbacks (WhatsApp, category tiles, product cards, external CTAs)
 */
export default function AnalyticsTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const siteConfig = useSiteConfig();
  const lastTrackedUrl = useRef<string>("");
  const [consentTick, setConsentTick] = useState(0);

  const consentRequired = siteConfig.seo.consentEnabled ?? true;
  const rawGa4 = (siteConfig.seo.ga4MeasurementId || "").trim();
  const ga4Id = /^G-[A-Z0-9]+$/i.test(rawGa4) ? rawGa4.toUpperCase() : null;
  const searchStr = searchParams.toString();

  // Re-evaluate tracking immediately when the visitor answers the consent banner
  useEffect(() => {
    const onConsentChanged = () => {
      lastTrackedUrl.current = "";
      setConsentTick((t) => t + 1);
    };
    window.addEventListener(CONSENT_EVENT_NAME, onConsentChanged);
    return () => window.removeEventListener(CONSENT_EVENT_NAME, onConsentChanged);
  }, []);

  const consentGranted =
    typeof window !== "undefined" && hasAnalyticsConsent(consentRequired);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    if (!hasAnalyticsConsent(consentRequired)) return;

    const fullUrl = searchStr ? `${pathname}?${searchStr}` : pathname;
    if (lastTrackedUrl.current === fullUrl) return;
    lastTrackedUrl.current = fullUrl;

    trackEvent({
      event_type: "page_view",
      path: fullUrl,
      requireConsent: consentRequired,
    });

    if (ga4Id && typeof window.gtag === "function") {
      window.gtag("config", ga4Id, { page_path: fullUrl });
    }

    if (pathname.startsWith("/product/")) {
      const slugOrId = pathname.replace("/product/", "").split("/")[0];
      const timer = setTimeout(() => {
        const cleanTitle = document.title.replace(/\s*\|\s*TouchGift.*$/i, "").trim();
        trackEvent({
          event_type: "product_view",
          path: fullUrl,
          target_type: "product",
          target_id: slugOrId,
          label: cleanTitle || slugOrId,
          requireConsent: consentRequired,
        });
      }, 150);
      return () => clearTimeout(timer);
    }

    if (pathname.startsWith("/shop")) {
      const q = searchParams.get("q");
      if (q && q.trim()) {
        trackEvent({
          event_type: "search",
          path: fullUrl,
          target_type: "search",
          label: q.trim().slice(0, 100),
          requireConsent: consentRequired,
        });
      }
      const cat = searchParams.get("category");
      if (cat) {
        trackEvent({
          event_type: "clickback",
          path: fullUrl,
          target_type: "category",
          target_id: cat,
          label: `Shop category: ${cat}`,
          requireConsent: consentRequired,
        });
      }
    }

    if (
      pathname === "/shop/checkout" ||
      pathname === "/checkout" ||
      pathname === "/corporate/checkout"
    ) {
      trackEvent({
        event_type: "checkout_start",
        path: fullUrl,
        target_type: "cta",
        label: "Entered checkout",
        requireConsent: consentRequired,
      });
    }

    if (pathname === "/payment-success") {
      trackEvent({
        event_type: "clickback",
        path: fullUrl,
        target_type: "checkout_complete",
        label: "Order payment completed",
        requireConsent: consentRequired,
      });
    }
  }, [pathname, searchStr, searchParams, consentRequired, consentTick, ga4Id]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (!hasAnalyticsConsent(consentRequired)) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const el = target.closest("a, button") as HTMLElement | null;
      if (!el) return;

      const href = el.getAttribute("href") || "";
      const explicitType = el.getAttribute("data-track-type") as AnalyticsTargetType | null;
      const explicitId = el.getAttribute("data-track-id") || undefined;
      const explicitLabel =
        el.getAttribute("data-track-label") || el.textContent?.trim().slice(0, 80) || "";

      if (explicitType) {
        trackEvent({
          event_type: "clickback",
          target_type: explicitType,
          target_id: explicitId || href || undefined,
          label: explicitLabel,
          requireConsent: consentRequired,
        });
        return;
      }

      if (href.includes("wa.me") || href.includes("whatsapp.com")) {
        trackEvent({
          event_type: "clickback",
          target_type: "whatsapp",
          target_id: "whatsapp",
          label: explicitLabel || "WhatsApp Chat",
          requireConsent: consentRequired,
        });
        return;
      }

      if (href.startsWith("/product/")) {
        const slugOrId = href.replace("/product/", "").split("?")[0];
        trackEvent({
          event_type: "clickback",
          target_type: "product",
          target_id: slugOrId,
          label: explicitLabel || slugOrId,
          requireConsent: consentRequired,
        });
        return;
      }

      if (href.startsWith("/shop?category=") || href.includes("category=")) {
        const cat = href.split("category=")[1]?.split("&")[0];
        trackEvent({
          event_type: "clickback",
          target_type: "category",
          target_id: cat,
          label: explicitLabel || cat,
          requireConsent: consentRequired,
        });
        return;
      }

      if (href.startsWith("http") && !href.includes(window.location.host)) {
        trackEvent({
          event_type: "clickback",
          target_type: "external",
          target_id: href.slice(0, 120),
          label: explicitLabel || href.slice(0, 80),
          requireConsent: consentRequired,
        });
      }
    };

    document.addEventListener("click", handleClick, { passive: true });
    return () => document.removeEventListener("click", handleClick);
  }, [consentRequired]);

  if (!ga4Id || !consentGranted || pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${ga4Id}`}
        strategy="afterInteractive"
      />
      <Script id="tg-ga4-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${ga4Id}', { anonymize_ip: true });`}
      </Script>
    </>
  );
}
