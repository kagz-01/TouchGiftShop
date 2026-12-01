-- ─────────────────────────────────────────────────────────────────────────────
-- Admin Analytics, Dynamic Site Settings (CMS) & Audit Log
-- Adds:
--   1. analytics_events   (first-party page visits, product views, clickbacks)
--   2. site_settings      (dynamic header navigation, MegaMenu, announcements)
--   3. categories columns (display_order, badge, is_hidden, icon_name)
--   4. admin_audit_logs   (audit trail for admin config & catalog edits)
-- ─────────────────────────────────────────────────────────────────────────────

BEGIN;

-- 1. First-party Analytics Events
CREATE TABLE IF NOT EXISTS analytics_events (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id   text NOT NULL,
  event_type   text NOT NULL
                 CHECK (event_type IN (
                   'page_view',
                   'product_view',
                   'clickback',
                   'cart_add',
                   'checkout_start',
                   'search'
                 )),
  path         text NOT NULL,
  referrer     text,
  utm_source   text,
  utm_medium   text,
  utm_campaign text,
  target_type  text,
  target_id    text,
  label        text,
  device       text NOT NULL DEFAULT 'unknown'
                 CHECK (device IN ('mobile', 'tablet', 'desktop', 'unknown')),
  metadata     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at
  ON analytics_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_type_created
  ON analytics_events (event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_target
  ON analytics_events (target_id, event_type)
  WHERE target_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_analytics_events_session
  ON analytics_events (session_id, created_at DESC);

ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages analytics events" ON analytics_events;
CREATE POLICY "Service role manages analytics events" ON analytics_events
  FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- 2. Dynamic Site Settings (Header, MegaMenu, Announcements, Category Overrides)
CREATE TABLE IF NOT EXISTS site_settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages site settings" ON site_settings;
CREATE POLICY "Service role manages site settings" ON site_settings
  FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Public read site settings" ON site_settings;
CREATE POLICY "Public read site settings" ON site_settings
  FOR SELECT TO anon, authenticated
  USING (true);

-- 3. Dynamic Category Display Columns
ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS badge         text,
  ADD COLUMN IF NOT EXISTS is_hidden     boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS icon_name     text;

-- Seed defaults for known categories only if badge/is_hidden aren't explicitly set
UPDATE categories SET badge = 'New'
  WHERE slug = 'fruits' AND badge IS NULL;

UPDATE categories SET is_hidden = true
  WHERE slug IN ('fruits-edibles', 'fruit-hampers', 'hampers') AND is_hidden = false;

-- 4. Admin Audit Logs
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action      text NOT NULL,
  entity_type text NOT NULL,
  entity_id   text,
  summary     text NOT NULL,
  diff        jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
  ON admin_audit_logs (created_at DESC);

ALTER TABLE admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages admin audit logs" ON admin_audit_logs;
CREATE POLICY "Service role manages admin audit logs" ON admin_audit_logs
  FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

COMMIT;
