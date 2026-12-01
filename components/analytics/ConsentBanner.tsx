"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, ShieldCheck, X } from "lucide-react";
import { useSiteConfig } from "@/components/layout/useSiteConfig";
import {
  getSavedConsent,
  requestVisitorGps,
  saveConsentDecision,
} from "@/lib/consent";
import { trackEvent } from "@/lib/analytics";

/**
 * Compact, non-blocking bottom-left privacy & location consent toast banner.
 * Gates GA4, Geo-IP region capture, and optional browser GPS area detection
 * in line with the Kenya Data Protection Act (2019).
 */
export default function ConsentBanner() {
  const siteConfig = useSiteConfig();
  const [visible, setVisible] = useState(false);
  const [shareExactGps, setShareExactGps] = useState(false);
  const [busy, setBusy] = useState(false);

  const enabled = siteConfig.seo.consentEnabled ?? true;
  const allowGpsPrompt = siteConfig.seo.allowGpsPrompt ?? true;
  const title = siteConfig.seo.consentTitle || "Privacy & Location Preferences";
  const message =
    siteConfig.seo.consentMessage ||
    "Allow analytics & approximate Kenyan delivery region so we can improve gift recommendations and measure store reach.";

  useEffect(() => {
    if (!enabled) {
      setVisible(false);
      return;
    }
    const saved = getSavedConsent();
    if (saved.status === "unset") {
      const timer = setTimeout(() => setVisible(true), 700);
      return () => clearTimeout(timer);
    }
  }, [enabled]);

  if (!enabled || !visible) return null;

  const handleAccept = async () => {
    setBusy(true);
    try {
      const gps = allowGpsPrompt && shareExactGps ? await requestVisitorGps() : null;
      saveConsentDecision("accepted", gps ?? undefined);
      setVisible(false);
      trackEvent({
        event_type: "clickback",
        target_type: "consent",
        target_id: gps ? "accepted_gps" : "accepted_geoip",
        label: gps ? "Accepted analytics + GPS area" : "Accepted analytics + region",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleNecessaryOnly = () => {
    saveConsentDecision("necessary");
    setVisible(false);
  };

  return (
    <aside
      role="dialog"
      aria-label="Privacy and location preferences"
      className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] left-3 right-3 sm:right-auto sm:w-[360px] md:bottom-5 md:left-5 z-40 rounded-2xl bg-[#1A000A]/95 text-white border border-[#D4A853]/30 shadow-[0_16px_40px_rgba(26,0,10,0.45)] backdrop-blur-md p-4"
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#9B1B5A]/40 border border-[#D4A853]/30 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-[#D4A853]" />
          </span>
          <h2 className="font-display font-bold text-sm leading-tight text-white">
            {title}
          </h2>
        </div>
        <button
          type="button"
          onClick={handleNecessaryOnly}
          aria-label="Close and use necessary cookies only"
          className="p-1 rounded-lg text-white/55 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-white/80 leading-relaxed mb-3">
        {message}{" "}
        <Link
          href="/privacy"
          className="underline decoration-[#D4A853]/70 text-[#D4A853] hover:text-white font-medium"
        >
          Privacy Policy
        </Link>
      </p>

      {allowGpsPrompt && (
        <label className="flex items-center gap-2 text-[11px] text-white/85 bg-white/5 border border-white/10 rounded-xl px-3 py-2 mb-3 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={shareExactGps}
            onChange={(e) => setShareExactGps(e.target.checked)}
            className="w-3.5 h-3.5 accent-[#D4A853] rounded"
          />
          <MapPin className="w-3.5 h-3.5 text-[#D4A853] shrink-0" />
          <span>Also share my delivery neighborhood (GPS)</span>
        </label>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={handleAccept}
          className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#9B1B5A] hover:bg-[#7A1345] text-white text-xs font-bold transition-colors disabled:opacity-60"
        >
          {busy ? "Saving…" : "Accept"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={handleNecessaryOnly}
          className="min-h-[40px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white/90 text-xs font-semibold transition-colors"
        >
          Necessary Only
        </button>
      </div>
    </aside>
  );
}
