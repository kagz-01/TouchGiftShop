# Platform-Wide SEO & GEO Optimization Plan — TouchGift Kenya

> **Project Type:** `WEB` (Next.js 14 App Router + Supabase + Dynamic Site CMS)  
> **Primary Agents:** `seo-specialist` → `backend-specialist` → `frontend-specialist` → `test-engineer`  
> **Goal:** Rank TouchGift across high-intent Kenyan search queries (*"gift shops in Kenya"*, *"same-day gift delivery Nairobi"*, *"corporate gifting Kenya"*, *"custom gift hampers Kenya"*, *"digital gift cards Kenya"*) and earn AI answer-engine citations (ChatGPT, Gemini, Perplexity, Claude) while giving the Admin live SEO controls inside TouchGift Desk.

---

## 1. Audited Baseline Gaps
- `seo_checker.py`: Failed (missing meta tags on client-rendered pages, duplicate brand suffixes).
- `geo_checker.py`: Average score **15%** — **zero JSON-LD Schema.org markup** anywhere (`NO_JSONLD`).
- `app/sitemap.ts`: Missing `/corporate`, `/corporate/*`, `/gift-finder`, `/pool/create`, `/gift-lab/build-hamper`, `/marketplace`, `/subscriptions`, `/delivery`, and exposed suppressed/hidden categories.
- Client routes (`/gift-finder`, `/gift-cards`, `/pool/create`, `/gift-lab/build-hamper`, `/corporate/catalog`, `/corporate/showroom`, `/corporate/build`, `/corporate/pools`, `/marketplace`, `/subscriptions`) lacked tailored metadata & canonicals.

---

## 2. Implementation Tasks

1. **Schema.org & GEO Library (`lib/seo-schema.ts`, `components/seo/JsonLd.tsx`)**
   - `LocalBusiness` / `GiftShop` + `WebSite` (`SearchAction`) in root layout
   - `Product` + `Offer` (KES) + `AggregateRating` + `BreadcrumbList` on product detail pages
   - `Service` + `FAQPage` + editorial Kenyan gifting guides on Home & Corporate pages
2. **Sitemap & Robots (`app/sitemap.ts`, `public/robots.txt`)**
   - Add all commercial/discovery/corporate routes; exclude `is_hidden` & suppressed category slugs via `getSiteConfig()`
   - Explicitly allow `Googlebot`, `GPTBot`, `PerplexityBot`, `OAI-SearchBot`, `Claude-Web` while blocking private/cart/admin paths
3. **Dynamic Route Metadata & Canonicals**
   - Fix double `| TouchGift` title suffixes across Home, Shop, Corporate, Gift Lab
   - Dynamic `generateMetadata` on `/shop` for category/occasion/search landing pages
   - Clean `layout.tsx` metadata files for all high-intent `"use client"` feature pages
4. **Visible Editorial Content + Admin SEO CMS (`lib/site-config.shared.ts`, `/admin/site`)**
   - Add clean Kenya Gifting & Corporate Capabilities guide (`components/seo/KenyaGiftingGuide.tsx`)
   - Expose SEO Title, Meta Description, Keywords & Google Search Console verification inside **TouchGift Desk → Site CMS**

---

## 3. Phase X Verification
- [x] Verified rendered HTML titles, canonicals, JSON-LD counts, sitemap, and robots live on production build (`next start`)
- [x] Verified zero double `| TouchGift` suffixes and zero suppressed legacy slugs in `sitemap.xml`
- [x] `npx tsc --noEmit`, `npx next lint`, and `npm run build` exited 0

## ✅ PHASE X COMPLETE
- Date: 2026-12-01
