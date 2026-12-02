import { supabaseAdmin } from "@/lib/supabase";
import {
  DEFAULT_SITE_CONFIG,
  SITE_CONFIG_KEY,
  SiteConfigSchema,
  type SiteConfig,
} from "@/lib/site-config.shared";

export * from "@/lib/site-config.shared";

/**
 * Loads live storefront configuration from `site_settings`, merging cleanly
 * over `DEFAULT_SITE_CONFIG` so partial rows or DB hiccups never break render.
 */
export async function getSiteConfig(): Promise<{ config: SiteConfig; updatedAt: string | null }> {
  try {
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("value, updated_at")
      .eq("key", SITE_CONFIG_KEY)
      .maybeSingle();

    if (error || !data?.value) {
      return { config: DEFAULT_SITE_CONFIG, updatedAt: null };
    }

    const rawVal = data.value as Record<string, unknown>;
    const rawHomepage = (rawVal.homepage as Record<string, unknown> | undefined) ?? {};
    const merged = {
      ...DEFAULT_SITE_CONFIG,
      ...rawVal,
      homepage: {
        ...DEFAULT_SITE_CONFIG.homepage,
        ...rawHomepage,
        heroImages: {
          ...DEFAULT_SITE_CONFIG.homepage.heroImages,
          ...((rawHomepage.heroImages as Record<string, unknown> | undefined) ?? {}),
        },
        heroSlides: {
          ...DEFAULT_SITE_CONFIG.homepage.heroSlides,
          ...((rawHomepage.heroSlides as Record<string, unknown> | undefined) ?? {}),
        },
      },
      seo: {
        ...DEFAULT_SITE_CONFIG.seo,
        ...((rawVal.seo as Record<string, unknown> | undefined) ?? {}),
      },
    };
    const parsed = SiteConfigSchema.safeParse(merged);
    if (!parsed.success) {
      return { config: DEFAULT_SITE_CONFIG, updatedAt: data.updated_at ?? null };
    }
    return { config: parsed.data, updatedAt: data.updated_at ?? null };
  } catch {
    return { config: DEFAULT_SITE_CONFIG, updatedAt: null };
  }
}

/**
 * Non-blocking audit logger for admin mutations. Never throws so a logging
 * failure does not abort an operational edit.
 */
export async function recordAdminAudit(entry: {
  action: string;
  entity_type: string;
  entity_id?: string | null;
  summary: string;
  diff?: Record<string, unknown>;
}): Promise<void> {
  try {
    await supabaseAdmin.from("admin_audit_logs").insert({
      action: entry.action,
      entity_type: entry.entity_type,
      entity_id: entry.entity_id ?? null,
      summary: entry.summary.slice(0, 300),
      diff: entry.diff ?? {},
    });
  } catch {
    // Non-fatal
  }
}
