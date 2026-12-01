-- ─────────────────────────────────────────────────────────────────────────────
-- Optional Indexed Columns for Visitor Geo Telemetry & Consent
-- Note: TouchGift telemetry already stores geo/consent inside metadata JSONB so
-- production works immediately; running this migration adds dedicated indexed
-- columns if you want SQL reporting directly in Supabase Studio.
-- ─────────────────────────────────────────────────────────────────────────────

BEGIN;

ALTER TABLE analytics_events
  ADD COLUMN IF NOT EXISTS country_code text,
  ADD COLUMN IF NOT EXISTS region text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS location_source text,
  ADD COLUMN IF NOT EXISTS consent_granted boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_analytics_events_geo
  ON analytics_events (country_code, city, created_at DESC)
  WHERE country_code IS NOT NULL;

COMMIT;
