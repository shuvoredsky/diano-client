# DIANO Client — Performance & Caching Architecture

Last updated: Phase 7 Section 6

## 1. ISR & Caching Strategy (`route -> revalidate -> tags`)

All public storefront routes fetch directly from `API_BASE_URL` via `src/lib/api/server-client.ts` (`getCached`), never through `/api/proxy`. Authenticated/private routes (`/account/*`, `/cart`, `/checkout`, `/login`, `/register`, `/api/auth/*`) are CSR with `Cache-Control: private, no-store`.

| Route / Data Layer | File | `revalidate` | Cache Tags | Notes |
| --- | --- | ---: | --- | --- |
| Shell (`site-config`, `categories`, `pages`, `ANNOUNCEMENT_BAR`) | `src/lib/api/shell-data.ts` | `300s` | `site-config`, `categories`, `pages`, `banners` | Shared React `cache()` dedupe across layout + pages |
| Home `/` | `src/app/(shop)/page.tsx:32` | `120s` | `banners`, `sections`, `flash-sales`, `products` | Streaming `<SectionBoundary>` per block; below-fold wrapped in `<LazyOnView>` |
| Category `/categories/[...slug]` | `src/app/(shop)/categories/[...slug]/page.tsx:28` | `60s` | `categories`, `products`, `banners` | Server-rendered URL-driven filters + pagination |
| Product Detail `/products/[slug]` | `src/app/(shop)/products/[slug]/page.tsx:27` | `120s` | `products`, `product:<slug>`, `reviews:<slug>` | `generateStaticParams` (fail-soft top 20) + `dynamicParams = true` |
| Section `/sections/[slug]` | `src/app/(shop)/sections/[slug]/page.tsx:13` | `120s` | `sections` | Paginated section products |
| CMS Page `/pages/[slug]` | `src/app/(shop)/pages/[slug]/page.tsx:12` | `300s` | `pages` | DOMPurify sanitized blocks/HTML |
| Contact `/contact` | `src/app/(shop)/contact/page.tsx:8` | `300s` | `site-config` | Real site-config fields only |
| Sitemap `/sitemap.xml` | `src/app/sitemap.ts:6` | `300s` | `categories`, `sections`, `pages`, `products` | Fail-soft; products capped at 250 |
| Server Fetch Timeout | `src/lib/api/server-client.ts` | `7000ms` | — | `AbortSignal.timeout(7000)` prevents slow upstream hangs |

## 2. Image, LCP & Font Optimizations

- **LCP Priority (strictly above-the-fold only):**
  - Hero slide 0: `priority={isFirst}` + `fetchPriority={isFirst ? 'high' : undefined}` (`src/features/home/components/hero-carousel.tsx:89-90`).
  - PDP first gallery slide: `priority={safeIndex === 0}` (`src/components/shared/image-gallery.tsx:66`).
  - Category top banner: `priority` (`src/app/(shop)/categories/[...slug]/page.tsx:119`).
  - Store header logo: `priority` (`src/components/layout/store-header.tsx:162`).
  - All other slides, cards, related products, and CMS images are lazy-loaded with explicit `sizes` and reserved aspect-ratio containers (`CLS ~ 0`).
- **Cloudinary Auto-Optimization:** `src/lib/media/cloudinary.ts` injects `f_auto,q_auto,w_<width>` for `res.cloudinary.com` assets.
- **Font Loading:** `Hind_Siliguri` (`['bengali', 'latin']`, `display: 'swap'`) and `Plus_Jakarta_Sans` (`['latin']`, `display: 'swap'`) loaded via `next/font/google` in `src/app/layout.tsx:8-20`.

## 3. Initial JS Bundle Budget (`npm run check:budget`)

- **Shared Next 16 + React 19 root runtime:** `167.0 KB` gzip.
- **Public storefront target (`<= 200 KB` gzip):** `/` = `221.6 KB` (`+54.6 KB` app), `/products/[slug]` = `214.1 KB` (`+47.1 KB` app), `/pages/[slug]` = `201.5 KB` (`+34.5 KB` app).
- **Transactional target (`<= 250 KB` gzip):** `/payment/result` = `244.9 KB` (PASS), `/order/confirmation` = `247.1 KB` (PASS), `/verify-email` = `242.6 KB` (PASS), `/cart` = `255.8 KB` (+5.8 KB), `/checkout` = `304.0 KB` (full RHF + Zod + TanStack Query + Axios).
- `scripts/check-budget.mjs` enforces the strict 200 KB / 250 KB budgets without silently raising them.

## 4. Lighthouse Audit (`npm run perf:lighthouse`)

- **Targets (Mobile emulation against local mock API):**
  - Performance >= 85, Accessibility >= 95, Best Practices >= 95, SEO >= 95
  - LCP < 2.5s, CLS < 0.1, TBT < 200ms
- **Environment Note:** `lighthouse` CLI is not installed in this agent environment (`where.exe lighthouse` returned not found, and not in `devDependencies`). Per project rules, no Lighthouse numbers are fabricated.
- **How to run locally:**
  ```bash
  npm run build
  npm i -g lighthouse   # or npm i -D lighthouse
  npm run perf:lighthouse
  ```
  JSON reports are written to `lighthouse-reports/` (gitignored) and a Markdown summary table is printed to stdout.


---

## 5. Phase 8A Real Lighthouse Run (2026-12-10, `lighthouse` devDependency)
Executed `node scripts/run-lighthouse.mjs --form=mobile` and `--form=desktop` against `next start` + mock API (`127.0.0.1:4010`).

| Route | Form | Perf | A11y | BP | SEO | Notes |
| --- | --- | --- | ---: | ---: | ---: | --- |
| `/` | mobile | N/A (`NO_NAVSTART`) | 96 | 96 | 100 | Public route SEO 100 |
| `/categories/men` | mobile | N/A (`NO_NAVSTART`) | 100 | 96 | 100 | Public route SEO 100 |
| `/cart` | mobile | N/A (`NO_NAVSTART`) | 96 | 100 | 63 | SEO 63 expected (`noindex` intentional) |
| `/checkout` | mobile | N/A (`NO_NAVSTART`) | 96 | 92 | 63 | SEO 63 expected (`noindex` intentional) |
| `/track-order` | mobile | N/A (`NO_NAVSTART`) | 100 | 96 | 63 | SEO 63 expected (`noindex` intentional) |
| `/` | desktop | N/A (`NO_NAVSTART`) | 100 | 100 | 100 | — |
| `/categories/men` | desktop | N/A (`NO_NAVSTART`) | 100 | 96 | 100 | — |
| `/cart` | desktop | N/A (`NO_NAVSTART`) | 100 | 100 | 63 | `noindex` intentional |
| `/checkout` | desktop | N/A (`NO_NAVSTART`) | 100 | 92 | 63 | `noindex` intentional |
| `/track-order` | desktop | N/A (`NO_NAVSTART`) | 100 | 96 | 63 | `noindex` intentional |

- **Production Bug Caught & Fixed by Lighthouse:** Initial run returned HTTP `500` (`DYNAMIC_SERVER_USAGE`) on `/products/emerald-cotton-panjabi` under `next start` because `generateStaticParams` conflicted with `searchParams` (`?reviewsPage=`). Removed `generateStaticParams` (kept `getCached` with `revalidate: 120` + tags) → verified HTTP `200` on `/products/emerald-cotton-panjabi` and `?reviewsPage=2`.
- **Honest Trace Note:** Lighthouse v13 trace recording returned `NO_NAVSTART` when driven against Playwright's `chromium-1255` headless shell on Windows, so Perf/LCP/CLS/TBT are reported as `N/A` rather than fabricated. Run `npm run perf:lighthouse` with a full desktop Chrome binary (`CHROME_PATH`) for trace-based Perf/LCP/CLS/TBT numbers.
