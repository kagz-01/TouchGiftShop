# Admin Control Center — Hybrid HCI Analytics, Dynamic CMS & Full Operations

> **Project Type:** `WEB` (Next.js 14 App Router + Supabase Postgres/Storage + Tailwind CSS)  
> **Primary Agents:** `database-architect` → `security-auditor` → `backend-specialist` → `frontend-specialist` → `test-engineer`

---

## 1. Overview & Hybrid HCI Design Strategy

Transform `/admin` from a static order counter into a **self-sufficient, zero-developer Operations & Experience Command Center**.

### Why "Hybrid HCI-Driven"?
Instead of generic SaaS card grids or overwhelming 20-tab back-office forms, the Admin UX blends three complementary HCI interaction paradigms:
1. **Command & Triage Hub (`/admin`)** — Progressive disclosure (Miller's Law: 5–7 key telemetry signals above the fold): live site visits, active shoppers, conversion funnel, clickbacks (WhatsApp, Checkout, Category Clicks), and an **Action Queue** highlighting only items needing human approval right now (unpaid/processing orders, pending corporate quotes, pending reviews, low stock).
2. **Direct-Manipulation Tables (`/admin/products`, `/admin/categories`, `/admin/orders`)** — Inline price/sale-price/stock editing, multi-select bulk actions (publish, hide, assign category, adjust prices), drag-and-drop Supabase image uploads, and one-click CSV catalog import UI backed by `/api/admin/products/import`.
3. **Live Split-Canvas Site Studio (`/admin/site`)** — Side-by-side editor for **Header Navigation / MegaMenu**, **Top Announcement & Seasonal Bar**, **Category Display Rules (labels, badges like `New 🍎`, hide/suppress, sort order)**, and **Homepage Featured Controls**, with instant visual preview before saving to Supabase `site_settings` and triggering Next.js `revalidatePath("/")`.

### Brand & Visual Guardrails
- **Brand Palette:** Burgundy `#9B1B5A`, Deep Obsidian `#1A000A`, Gold `#D4A853`, Warm Surface `#FAF7F5` / Crisp Slate `#F8F7F6`
- **Purple Ban:** Zero `purple-*`, `violet-*`, `indigo-*` classes anywhere
- **Touch Targets & Responsive Admin Chrome:** Unified collapsible sidebar + mobile top drawer (`AdminShell`) replacing the duplicated nav header currently copy-pasted across every `/admin/*` page

---

## 2. Success Criteria

- [ ] **First-Party Analytics:** Tracks page visits, unique anonymous sessions, product detail views, search queries, cart adds, checkout starts, and **clickbacks** (WhatsApp clicks, external/CTA clicks, promo banner clicks, category tile clicks) with 24h / 7d / 30d / 90d range filtering, top products, top referrers/UTMs, and device split.
- [ ] **Dynamic Header & Storefront CMS:** Admin can add/edit/reorder/hide MegaMenu tabs, dropdown links, "Expanding Range" items, Header search quick-pills, Top Announcement messages, and Category labels/badges (`New 🍎`, hidden slugs) — changes go live on storefront immediately via `revalidatePath` + SWR/API fallback.
- [ ] **Frictionless Catalog & Media Management:** Admin can drag-and-drop multiple images directly to Supabase Storage (`products` bucket), inline-edit price/sale price/stock/status in the product table, bulk import CSVs via UI, and manage categories (create, rename, icon/badge, hide/show, product counts) without developer intervention.
- [ ] **Unified Orders & Approvals Pipeline:** Dedicated approval queues for Orders (`pending_payment` → `processing` → `wrapped` → `dispatched` → `delivered`, payment proof/notes, cancel/refund), Corporate Quotes (`/admin/quotes`), and Customer Reviews (`/admin/reviews`), plus an **Audit Log** recording admin actions.
- [ ] **Security & Verification:** Every `/api/admin/*` route validates `requireAdmin()`/`verifyAdmin()`, validates payloads with Zod, passes `npx tsc --noEmit`, `npm run lint`, and security/UX audits.

---

## 3. Tech Stack & Architecture Decisions

| Layer | Choice | Rationale |
|---|---|---|
| **Database** | Supabase Postgres (`db/migrations/*.sql`) via `scripts/migrate.mjs` | Zero external infrastructure; joins directly with `products`, `categories`, `orders` |
| **Analytics Ingestion** | First-party `POST /api/analytics/collect` using `navigator.sendBeacon` + `fetch(..., { keepalive: true })` | Ad-blocker resilient, non-blocking, respects `DNT`/bot filtering, excludes `/admin` traffic |
| **Site Config Storage** | `site_settings` JSONB key-value table with schema validation + hardcoded TS defaults as resilient fallback | Site never breaks even if DB row is missing or momentarily unreachable |
| **Media Upload** | Server-side `/api/admin/upload` → Supabase Storage `products` bucket with MIME/size validation & optional `sharp` WebP optimization | Avoids exposing Storage write policies to browsers; reuses existing `sharp` dependency |
| **Admin Auth & Audit** | Existing `tg_admin_session` cookie + new `admin_audit_logs` table (who/what/before/after/timestamp) | Preserves proven auth while adding accountability and rollback visibility |
| **Charts & Visualization** | Custom lightweight SVG/Canvas responsive charts (Sparklines, Area Trend, Funnel Bars) in pure Tailwind + React | Zero bloated chart library added to bundle; full TouchGift styling & interactive tooltips |

---

## 4. Proposed File Structure

```plaintext
db/migrations/
└── 2026-12-01-admin-analytics-and-cms.sql   # analytics_events, site_settings, categories extras, admin_audit_logs

lib/
├── site-config.ts                           # Typed SiteConfig schema, defaults, cached server loader + invalidation
└── analytics.ts                             # Client tracker helper + event types + bot/path guards

app/api/
├── analytics/collect/route.ts               # Public non-blocking event ingestion (validated, rate-safe)
├── site-config/route.ts                     # Public cached GET for storefront dynamic menus/banners
└── admin/
    ├── analytics/route.ts                   # Aggregated visits, clickbacks, funnel, top products, referrers
    ├── site-config/route.ts                 # Admin GET/PUT for header, MegaMenu, announcements, storefront config
    ├── categories/route.ts                  # Extended with POST/PATCH/DELETE + product counts + badges/order
    ├── upload/route.ts                      # Direct image upload to Supabase Storage (WebP conversion via sharp)
    ├── approvals/route.ts                   # Unified pending queue (orders awaiting action, quotes, reviews)
    └── audit/route.ts                       # Recent admin activity trail

components/
├── analytics/
│   └── AnalyticsTracker.tsx                 # Mounted in LayoutWrapper; auto-tracks pageviews & delegated CTA/product clickbacks
├── admin/
│   ├── AdminShell.tsx                       # Unified responsive admin chrome (sidebar, mobile menu, quick command bar)
│   ├── AnalyticsCharts.tsx                  # Interactive SVG traffic/revenue/clickback charts & funnel visualizer
│   ├── BulkCsvImportModal.tsx               # Drag/paste CSV uploader + column preview + dry-run/summary for /api/admin/products/import
│   └── ImageUploader.tsx                    # Multi-image drag-and-drop uploader to /api/admin/upload with primary + gallery ordering
└── layout/
    ├── Header.tsx                           # Reads dynamic announcements & quick search tags from SiteConfig
    ├── MegaMenu.tsx                         # Reads dynamic menu structure, Expanding Range, labels & suppressions from SiteConfig
    └── CategoryRail.tsx                     # Reads dynamic category badges/order/hidden flags

app/admin/
├── page.tsx                                 # Hybrid Command Hub: Traffic + Clickbacks + Revenue + Funnel + Action Queue
├── site/page.tsx                            # Live Split-Canvas Storefront Studio (Header, MegaMenu, Announcements, Category Badges)
├── categories/page.tsx                      # Full Category Manager (Create, Rename, Suppress/Hide, Badges, Product Counts)
├── quotes/page.tsx                          # Dedicated Corporate Quotes & Customizer Proof Approval Workspace
├── products/page.tsx                        # Upgraded with AdminShell, inline quick-edit, ImageUploader, BulkCsvImportModal
├── orders/page.tsx                          # Upgraded with AdminShell, quick status/payment approval actions
├── bundles/page.tsx                         # Wrapped in AdminShell for consistent navigation
├── templates/page.tsx                       # Wrapped in AdminShell for consistent navigation
└── reviews/page.tsx                         # Wrapped in AdminShell + unified approval badge
```

---

## 5. Task Breakdown (Ordered & Verifiable)

### Phase 1 — Database & Security Foundation (`database-architect`, `security-auditor`)

#### Task 1.1: Database Migration for Analytics, CMS & Audit Trail
- **Agent:** `database-architect` | **Skills:** `database-design`
- **Priority:** P0 | **Dependencies:** None
- **INPUT:** Existing `db/schema.sql` (`categories`, `products`, `orders`, `admin_sessions`, `corporate_quote_requests`, `reviews`)
- **OUTPUT:** `db/migrations/2026-12-01-admin-analytics-and-cms.sql` creating:
  - `analytics_events` (`id`, `session_id`, `event_type`, `path`, `referrer`, `utm_source`, `utm_medium`, `utm_campaign`, `target_type`, `target_id`, `label`, `metadata jsonb`, `device`, `created_at`) + indexes on `(created_at DESC)`, `(event_type, created_at)`, `(target_id, event_type)`
  - `site_settings` (`key text primary key`, `value jsonb`, `updated_at timestamptz`) seeded with default `navigation`, `announcements`, `category_display`, `homepage_controls`
  - `categories` safe column additions (`display_order int`, `badge text`, `is_hidden bool default false`, `icon_name text`)
  - `admin_audit_logs` (`id`, `action`, `entity_type`, `entity_id`, `summary`, `diff jsonb`, `created_at`)
- **VERIFY:** Run `node scripts/migrate.mjs --file 2026-12-01-admin-analytics-and-cms.sql` and confirm tables/indexes exist in Postgres without error.

#### Task 1.2: Shared SiteConfig Library & Public/Admin Access Boundaries
- **Agent:** `backend-specialist` + `security-auditor` | **Skills:** `api-patterns`, `clean-code`
- **Priority:** P0 | **Dependencies:** Task 1.1
- **INPUT:** Hardcoded constants across `MegaMenu.tsx`, `Header.tsx`, `app/api/categories/route.ts`
- **OUTPUT:** `lib/site-config.ts` (Zod schemas, strong TS defaults matching current live production config so zero visual regression occurs, `getSiteConfig()`, `recordAdminAudit()`)
- **VERIFY:** `npx tsc --noEmit` passes; unit check confirms invalid CMS JSON is rejected cleanly and fallback defaults match production navigation.

---

### Phase 2 — Backend APIs (`backend-specialist`)

#### Task 2.1: First-Party Analytics Collection & Query APIs
- **Agent:** `backend-specialist` | **Skills:** `api-patterns`, `database-design`
- **Priority:** P0 | **Dependencies:** Task 1.1
- **INPUT:** Storefront pageviews, clicks, cart/checkout actions
- **OUTPUT:**
  - `app/api/analytics/collect/route.ts` (validates payload with Zod, filters common bots/admin routes, batches or inserts cleanly, returns `204`)
  - `app/api/admin/analytics/route.ts` (admin-guarded; supports `range=24h|7d|30d|90d`; returns daily visits/unique sessions series, clickbacks breakdown `[whatsapp, category, banner, product_click, search, checkout]`, top viewed/clicked products joined with `products`, conversion funnel `[Visit -> Product View -> Add to Cart -> Checkout -> Paid Order]`, top paths, top referrers/UTMs, device split)
- **VERIFY:** POST sample `page_view` & `clickback` events → query `/api/admin/analytics?range=7d` → verify accurate aggregates and `401` when unauthenticated.

#### Task 2.2: Dynamic Storefront CMS & Category Management APIs
- **Agent:** `backend-specialist` | **Skills:** `api-patterns`
- **Priority:** P0 | **Dependencies:** Task 1.2
- **INPUT:** `site_settings`, `categories`, `/api/categories`
- **OUTPUT:**
  - `app/api/site-config/route.ts` (public cached `GET`, `s-maxage=60`)
  - `app/api/admin/site-config/route.ts` (admin `GET`/`PUT`, Zod validation, `admin_audit_logs` write, `revalidatePath("/", "layout")`)
  - `app/api/admin/categories/route.ts` (add `POST`, `PATCH`, `DELETE` with product count check before delete, slug uniqueness, display order/badge/hidden support, `revalidatePath`)
  - Update `app/api/categories/route.ts` to read dynamic suppressions, display names, badges, and ordering from `site_settings` + `categories` instead of hardcoded constants
- **VERIFY:** Toggle category label/visibility or MegaMenu item via `/api/admin/site-config` → verify `/api/site-config` & `/api/categories` reflect change immediately.

#### Task 2.3: Media Upload & Unified Approvals APIs
- **Agent:** `backend-specialist` | **Skills:** `api-patterns`, `nodejs-best-practices`
- **Priority:** P1 | **Dependencies:** Task 1.1
- **INPUT:** Image files (PNG/JPEG/WebP), pending orders, corporate quotes, reviews
- **OUTPUT:**
  - `app/api/admin/upload/route.ts` (multipart upload, max 5MB, optional WebP conversion via `sharp`, uploads to Supabase `products` bucket, returns `{ url }`)
  - `app/api/admin/approvals/route.ts` (returns counts + actionable items for Orders needing review/fulfillment, Pending Corporate Quotes, Pending Reviews, Out-of-Stock items)
  - `app/api/admin/products/route.ts` enhancement for `PATCH` bulk updates (batch price, stock, status, category assignment)
- **VERIFY:** Upload a test WebP image (via API test), confirm public URL resolves; verify `/api/admin/approvals` requires admin auth.

---

### Phase 3 — Storefront Wiring (Dynamic Site + Analytics Tracker) (`frontend-specialist`)

#### Task 3.1: Non-Blocking Analytics & Clickback Tracker
- **Agent:** `frontend-specialist` | **Skills:** `nextjs-react-expert`, `clean-code`
- **Priority:** P0 | **Dependencies:** Task 2.1
- **INPUT:** `LayoutWrapper.tsx`, `lib/analytics.ts`
- **OUTPUT:** `components/analytics/AnalyticsTracker.tsx` tracking route changes, `data-track-*` / `wa.me` / checkout / product card clickbacks, and product detail views cleanly via `sendBeacon` without affecting LCP/INP.
- **VERIFY:** Browse `/`, `/shop`, `/product/[id]`, click WhatsApp CTA → verify `analytics_events` rows populate without console errors or layout shift.

#### Task 3.2: Wire Storefront Header, MegaMenu & CategoryRail to Live SiteConfig
- **Agent:** `frontend-specialist` | **Skills:** `nextjs-react-expert`, `frontend-design`
- **Priority:** P0 | **Dependencies:** Task 2.2
- **INPUT:** `components/layout/Header.tsx`, `components/layout/MegaMenu.tsx`, `components/home/CategoryRail.tsx`, `components/home/SeasonalPromptBar.tsx`
- **OUTPUT:** Header announcements, quick-search tags, MegaMenu tabs/links/"Expanding Range", and category badges (`New 🍎`, hidden categories) hydrate from `/api/site-config` while keeping hardcoded defaults as instant SSR/initial render fallback (zero flash).
- **VERIFY:** Update header announcement + MegaMenu link from Studio → reload `/` → confirm live storefront reflects changes immediately.

---

### Phase 4 — Hybrid HCI Admin Control Center UI (`frontend-specialist`)

#### Task 4.1: Unified `AdminShell` + Hybrid Analytics & Action Command Hub (`/admin`)
- **Agent:** `frontend-specialist` | **Skills:** `frontend-design`, `tailwind-patterns`, `nextjs-react-expert`
- **Priority:** P0 | **Dependencies:** Task 2.1, Task 2.3
- **INPUT:** `app/admin/page.tsx`, `AnalyticsCharts.tsx`
- **OUTPUT:**
  - `components/admin/AdminShell.tsx` (responsive persistent sidebar on desktop + mobile drawer, quick command jump `/` or search, live pending badge counts for Orders/Quotes/Reviews, Logout)
  - Upgraded `/admin` Command Hub: Time-range selector (`24h`, `7d`, `30d`, `90d`), KPI strip (Visits, Unique Visitors, Clickbacks, Conversion Rate, Orders, Revenue), interactive SVG Traffic & Clickback Trend chart, Conversion Funnel bars, Clickback Channels breakdown (WhatsApp, Categories, Search, Cart, Checkout), Top Viewed/Clicked Products table, Traffic Sources/Devices, plus live **Needs Approval** triage queue & recent Audit log.
- **VERIFY:** Open `/admin` on desktop (1280px) and mobile (375px) — zero horizontal overflow, clean brand colors (no purple), live real-time + manual refresh working.

#### Task 4.2: Live Split-Canvas Storefront & Header Studio (`/admin/site`)
- **Agent:** `frontend-specialist` | **Skills:** `frontend-design`, `tailwind-patterns`
- **Priority:** P0 | **Dependencies:** Task 2.2, Task 3.2, Task 4.1
- **INPUT:** `site_settings` navigation, announcements, homepage hero/section toggles
- **OUTPUT:** `/admin/site` — Interactive editor with live visual Header & Menu preview:
  - Top Announcement Bar editor (add/edit/delete/reorder banner messages, toggle seasonal countdown bar)
  - Search Quick-Pills editor
  - MegaMenu Builder (edit tabs, sections, links, URLs, descriptions, reorder up/down, toggle visibility, edit "Expanding Range" items)
  - Publish button + Discard/Reset to Defaults
- **VERIFY:** Edit a MegaMenu item & announcement in `/admin/site` → save → verify live header updates cleanly.

#### Task 4.3: Upgraded Catalog, Media Upload, Bulk CSV & Category Manager (`/admin/products`, `/admin/categories`)
- **Agent:** `frontend-specialist` | **Skills:** `frontend-design`, `nextjs-react-expert`
- **Priority:** P1 | **Dependencies:** Task 2.2, Task 2.3, Task 4.1
- **INPUT:** Existing `app/admin/products/page.tsx`
- **OUTPUT:**
  - `components/admin/ImageUploader.tsx` (drag & drop / multi-select upload directly to Supabase Storage, primary image swap, gallery reorder/remove — solves both URL friction and multi-image management)
  - `components/admin/BulkCsvImportModal.tsx` (drag `.csv` or paste CSV, live row preview + template download, submits to `/api/admin/products/import`, shows created/updated/errors summary)
  - Inline Quick-Edit mode in `/admin/products` (fast editing of price, sale price, stock status, published/draft without modal friction + multi-select bulk actions)
  - New `/admin/categories` page (create category, edit display name/slug/badge like `New 🍎`, hide/suppress from nav, reorder, view stocked count, safe delete)
- **VERIFY:** Upload an image via UI, inline-edit a price, import 2 test CSV rows (then delete test rows), and add/edit a category badge.

#### Task 4.4: Unified Approvals — Orders, Corporate Quotes (`/admin/quotes`) & Existing Admin Pages
- **Agent:** `frontend-specialist` | **Skills:** `frontend-design`, `clean-code`
- **Priority:** P1 | **Dependencies:** Task 2.3, Task 4.1
- **INPUT:** `app/admin/orders/page.tsx`, `app/admin/orders/[id]/page.tsx`, `app/admin/reviews/page.tsx`, `app/admin/bundles/page.tsx`, `app/admin/templates/page.tsx`, `app/api/corporate/quotes/route.ts`
- **OUTPUT:**
  - Wrap Orders, Bundles, Templates, Reviews in unified `AdminShell`
  - Quick one-click order stage advance/approve buttons (`Approve Payment → Processing`, `Mark Wrapped`, `Dispatch`, `Mark Delivered`) on `/admin/orders`
  - New `/admin/quotes` page wired to `/api/corporate/quotes` (status filter tabs, search, inline quote amount/validity/notes editor, approve/accept/decline workflow)
- **VERIFY:** Inspect `/admin/orders`, `/admin/quotes`, `/admin/reviews`, `/admin/bundles`, `/admin/templates` — consistent shell navigation, working actions.

---

### Phase X — Verification & Quality Gates (`test-engineer`, `security-auditor`)

- [x] **Database:** `node scripts/migrate.mjs --status` shows `2026-12-01-admin-analytics-and-cms.sql` applied
- [x] **TypeScript & Lint:** `npx tsc --noEmit && npm run lint` → 0 errors in new/modified files
- [x] **Purple Ban Scan:** Zero `purple-`, `violet-`, `indigo-` Tailwind classes in new/edited files
- [x] **Security Audit:** `security_scan.py` zero findings in new/edited files; every `/api/admin/*` route rejects unauthenticated requests (`403`/`401`)
- [x] **Production Build:** `npm run build` succeeds cleanly
- [x] **Smoke Verification:** Confirmed `/api/site-config`, `/api/categories` (`200`), `/api/analytics/collect` (`204`), and admin endpoint guards (`403`)
- [x] **TouchGift Desk PWA Isolation:** Dedicated `public/manifest-admin.json` (`id: "/admin/"`, `scope: "/admin"`), `public/sw-admin.js`, `/admin/login`, and bespoke Obsidian/Gold icons (`admin-icon-192.png`, `admin-icon-512.png`)
- [x] **Full Dynamic Storefront & Operations Consoles:** Homepage Hero/Sections/Cutoff CMS (`/admin/site` + `app/page.tsx` + `StorytellingHome.tsx` + `CutoffCountdown.tsx`), Delivery Slots & Riders (`/admin/delivery`), Gift Cards / Pools / Corporate B2B (`/admin/programs`)

## ✅ PHASE X COMPLETE
- Date: 2026-12-01
