# DIANO Client — Implemented Features Inventory

> **No Dummy Data Guarantee:** Every product, category, banner, section, price, cart line, shipping charge, coupon discount, CMS page, and contact field rendered in `src/` comes strictly from `diano-server` APIs (or graceful empty/error states when absent). Zero mock data exists in `src/`; E2E fixtures live exclusively under `tests/e2e/`.

> **AI Capabilities:** Planned for **Phase 8 (Deploy + AI Hooks)** — not shipped in Phases 1–7.

## Implemented Storefront Features (15 Core Features)

| # | Feature | Routes / Key Files | Test Proofs |
| --- | --- | --- | --- |
| 1 | **Single-Source Brand Theming & Light/Dark Mode** | `src/styles/theme.css`, `docs/THEMING.md`, `scripts/check-contrast.mjs` | `tests/unit/theme/contrast.test.ts` + `a11y-all-routes.spec.ts` |
| 2 | **Responsive Storefront Shell & Unlimited-Depth Mega-Menu** | `src/app/(shop)/layout.tsx`, `src/components/layout/*` | `tests/unit/shell/shell.test.tsx`, `tests/e2e/shell.spec.ts` |
| 3 | **Streaming Home Page (Hero, Category Strip, Flash Sales, Dynamic Sections)** | `src/app/(shop)/page.tsx`, `src/features/home/*` | `tests/unit/home/*`, `tests/e2e/home.spec.ts` |
| 4 | **Multi-Depth Category Catalog, URL-Driven Filters, Sorting & Pagination** | `src/app/(shop)/categories/[...slug]/page.tsx`, `src/features/catalog/*` | `tests/unit/catalog/*`, `tests/e2e/catalog.spec.ts` |
| 5 | **Product Search & Curated Sections** | `src/app/(shop)/search/page.tsx`, `src/app/(shop)/sections/[slug]/page.tsx` | `tests/e2e/catalog.spec.ts` |
| 6 | **Product Detail Page (Gallery, Variants, Decimal Pricing, Reviews, Related)** | `src/app/(shop)/products/[slug]/page.tsx`, `src/features/catalog/components/*` | `tests/unit/catalog/*`, `tests/e2e/catalog.spec.ts` |
| 7 | **Same-Origin Auth BFF (HttpOnly Refresh Cookie, Single-Flight 401, Multi-Tab Sync)** | `src/app/api/auth/[...action]/route.ts`, `src/app/(auth)/*`, `src/features/auth/*` | `tests/unit/auth/*`, `tests/e2e/account.spec.ts` |
| 8 | **Customer Account Area (Profile, Addresses CRUD, Orders, Cancel, Invoice, Returns)** | `src/app/(account)/account/*`, `src/features/account/*` | `tests/unit/account/*`, `tests/e2e/account.spec.ts` |
| 9 | **Wishlist (Optimistic Toggle, Guest Login Intent, Move-to-Cart)** | `src/app/(account)/account/wishlist/page.tsx`, `src/features/wishlist/*` | `tests/unit/wishlist/*`, `tests/e2e/account.spec.ts` |
| 10 | **Verified Product Reviews (By Slug, Duplicate/Permission Handling)** | `src/features/reviews/*` | `tests/unit/reviews/*`, `tests/e2e/account.spec.ts` |
| 11 | **Real-Time Order & Payment Updates (Authenticated Socket.IO)** | `src/features/account/hooks/use-order-realtime.ts` | `tests/e2e/account.spec.ts` |
| 12 | **Guest + Authenticated Cart, Mini-Cart Drawer, Validation & Login Merge** | `src/app/(shop)/cart/page.tsx`, `src/features/cart/*` | `tests/unit/cart/*`, `tests/e2e/cart.spec.ts` |
| 13 | **Single-Page Checkout (COD + SSLCOMMERZ, Coupons, Shipping, Idempotency-Key, Consent-Only Recovery)** | `src/app/(checkout)/checkout/page.tsx`, `src/features/checkout/*` | `tests/unit/checkout/*`, `tests/e2e/checkout.spec.ts`, `critical-flows.spec.ts` |
| 14 | **Server-Verified Payment Result, Order Confirmation & Public Track Order** | `src/app/(shop)/payment/result/page.tsx`, `src/app/(shop)/order/confirmation/page.tsx`, `src/app/(shop)/track-order/page.tsx` | `tests/e2e/payment-confirmation.spec.ts`, `tests/e2e/track-order.spec.ts` |
| 15 | **Sanitized CMS Pages, Site-Config Contact, Dynamic SEO (`sitemap.ts`, `robots.ts`, Safe JSON-LD) & Resilience Boundaries** | `src/app/(shop)/pages/[slug]/page.tsx`, `src/app/(shop)/contact/page.tsx`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/global-error.tsx` | `tests/unit/cms/*`, `tests/unit/seo/*`, `tests/unit/resilience/*`, `tests/unit/security/*` |

## Cross-Cutting Standards
- **Light & Dark Mode:** Token-driven (`src/styles/theme.css`), WCAG AA verified via `npm run check:contrast` and Playwright axe.
- **Responsive:** Audited at `360px`, `768px`, and `1280px` with 0 horizontal overflow (`tests/e2e/visual-capture.spec.ts`).
- **Loading / Empty / Error States:** Streaming `<SectionBoundary>`, dimension-matched skeletons, retryable `<ErrorState>`, and friendly `<EmptyState>` on every route.
- **Money & Dates:** 100% Decimal-string formatting (`MoneyText` / `lib/format/decimal.ts`, zero float math) and `Asia/Dhaka` timezone (`DateText`).
