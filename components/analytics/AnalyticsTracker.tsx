"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { trackEvent, type AnalyticsTargetType } from "@/lib/analytics";

/**
 * Global non-blocking telemetry observer:
 * - Tracks unique page views on route/query transitions
 * - Detects product detail views, search queries, and checkout starts
 * - Captures clickbacks (WhatsApp, category tiles, product cards, external CTAs)
 */
export default function AnalyticsTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedUrl = useRef<string>("");

  const searchStr = searchParams.toString();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;

    const fullUrl = searchStr ? `${pathname}?${searchStr}` : pathname;
    if (lastTrackedUrl.current === fullUrl) return;
    lastTrackedUrl.current = fullUrl;

    trackEvent({ event_type: "page_view", path: fullUrl });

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
        });
      }
    }

    if (pathname === "/shop/checkout" || pathname === "/checkout") {
      trackEvent({
        event_type: "checkout_start",
        path: fullUrl,
        target_type: "cta",
        label: "Entered checkout",
      });
    }
  }, [pathname, searchStr, searchParams]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const el = target.closest("a, button") as HTMLElement | null;
      if (!el) return;

      const href = el.getAttribute("href") || "";
      const explicitType = el.getAttribute("data-track-type") as AnalyticsTargetType | null;
      const explicitId = el.getAttribute("data-track-id") || undefined;
      const explicitLabel = el.getAttribute("data-track-label") || el.textContent?.trim().slice(0, 80) || "";

      if (explicitType) {
        trackEvent({
          event_type: "clickback",
          target_type: explicitType,
          target_id: explicitId || href || undefined,
          label: explicitLabel,
        });
        return;
      }

      if (href.includes("wa.me") || href.includes("whatsapp.com")) {
        trackEvent({
          event_type: "clickback",
          target_type: "whatsapp",
          target_id: "whatsapp",
          label: explicitLabel || "WhatsApp Chat",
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
        });
        return;
      }

      if (href.startsWith("http") && !href.includes(window.location.host)) {
        trackEvent({
          event_type: "clickback",
          target_type: "external",
          target_id: href.slice(0, 120),
          label: explicitLabel || href.slice(0, 80),
        });
      }
    };

    document.addEventListener("click", handleClick, { capture: true, passive: true });
    return () => document.removeEventListener("click", handleClick, { capture: true });
  }, []);

  return null;
}
