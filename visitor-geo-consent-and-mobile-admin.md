# TouchGift Visitor Geo Consent & Full Mobile Admin Overhaul

## Scope
1. **Privacy & Location Consent (`A1`, `A4`)**:
   - Compact non-blocking bottom-left/bottom-toast consent banner (`components/analytics/ConsentBanner.tsx`) aligned with Kenya Data Protection Act 2019: `Accept` (analytics + approximate Geo-IP location), `Necessary Only`, plus optional `Detect Delivery Area` GPS opt-in (`navigator.geolocation`) and configurable Google Analytics 4 (`G-...`) support.
   - CMS controls inside TouchGift Desk → *SEO, Analytics & Consent* (`lib/site-config.shared.ts`, `lib/site-config.ts`, `app/admin/site/page.tsx`).
2. **Visitor Geography, Live Shoppers & Abandoned Carts (`A2`)**:
   - Edge Geo-IP extraction (`x-vercel-ip-country`, `x-vercel-ip-country-region`, `x-vercel-ip-city`, `x-vercel-ip-latitude`, `x-vercel-ip-longitude`, `cf-ipcountry`) inside `app/api/analytics/collect/route.ts` persisted safely in `analytics_events.metadata.geo` + consent stats & checkout completion markers.
   - Optional indexed migration `db/migrations/2026-12-01-visitor-geo-consent.sql`.
   - Command Hub (`app/admin/page.tsx` + `app/api/admin/analytics/route.ts`) displaying **Live Active Shoppers Now**, **Visitor Geography & Consent**, and **Abandoned Carts & Drop-off Value** alongside existing funnel metrics and CSV export.
3. **Full Mobile-First PWA Overhaul Across All `/admin/*` Pages (`A3`)**:
   - Sticky bottom mobile navigation bar (`Hub`, `Orders`, `Delivery`, `Products`, `More`) with live pending badges in `components/admin/AdminShell.tsx`.
   - Mobile card-stacked equivalents for desktop tables (`orders`, `delivery`, `programs`, `products`, `categories`), responsive `grid-cols-1 sm:grid-cols-*` forms, `44px+` touch targets, sticky mobile CMS save bar, and zero horizontal overflow at `390px` viewport.

## Purple Ban & Palette Guard
- Zero `purple-*`, `violet-*`, `indigo-*` classes anywhere; stick to TouchGift `#1A000A`, `#9B1B5A`, `#D4A853`, `#FAF7F5`, `stone-*`, and crisp semantic emerald/amber/rose indicators.

## Phase 4: Customers & Recipients CRM (`/admin/customers`)
- **API (`app/api/admin/customers/route.ts`):** Protected `GET` / `PATCH` / `POST` / `DELETE` endpoints aggregating `auth.users`, `profiles`, `orders` recipients, and `site_settings` (`recipient_labels`) with Resend/SendGrid promo dispatch, Supabase recovery password links, suspend/restore (`ban_duration`), and safe deletion.
- **UI (`app/admin/customers/page.tsx` + `components/admin/AdminShell.tsx`):** Mobile-first cards + desktop table across **Registered Accounts** and **Order Recipients**, Edit/Name modals, Password Reset copy + WhatsApp/Email link modal, Festive Promo Email Composer with seasonal presets, and CSV export.

## Verification
- Purple Ban scan: `PURPLE_BAN_CLEAN`
- `npx tsc --noEmit`: exit `0`
- `npx next lint` (Customers & AdminShell): zero warnings/errors
- Clean production build (`rm -rf .next/cache && npm run build`): exit `0`

