"use client";

import { useEffect, useState } from "react";
import { DEFAULT_SITE_CONFIG, type SiteConfig } from "@/lib/site-config.shared";

let cachedConfig: SiteConfig | null = null;
let inflight: Promise<SiteConfig> | null = null;

function loadSiteConfig(): Promise<SiteConfig> {
  if (cachedConfig) return Promise.resolve(cachedConfig);
  if (!inflight) {
    inflight = fetch("/api/site-config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.config) {
          cachedConfig = d.config as SiteConfig;
          return cachedConfig;
        }
        return DEFAULT_SITE_CONFIG;
      })
      .catch(() => DEFAULT_SITE_CONFIG)
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export function useSiteConfig(initialConfig?: SiteConfig): SiteConfig {
  const [config, setConfig] = useState<SiteConfig>(
    cachedConfig ?? initialConfig ?? DEFAULT_SITE_CONFIG
  );

  useEffect(() => {
    if (initialConfig && !cachedConfig) {
      cachedConfig = initialConfig;
    }
    let alive = true;
    loadSiteConfig().then((cfg) => {
      if (alive) setConfig(cfg);
    });
    return () => {
      alive = false;
    };
  }, [initialConfig]);

  return config;
}
