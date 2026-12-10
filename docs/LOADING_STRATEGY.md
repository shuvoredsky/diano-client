# DIANO Storefront (`diano-client`) — Streaming, Caching & Loading Architecture

> **Core Principle:** Data loads one-by-one; the user never waits on the slowest API request; skeletons reserve exact aspect-ratios so CLS stays near `0`.

## 1. Shell Caching (Server Components)
The `(shop)` layout shell (`AnnouncementBar`, `Header`, `CategoryNav`, `Footer`) fetches public storefront data directly from `API_BASE_URL` via `getCached()` (`src/lib/api/server-client.ts`) with Next.js ISR caching:
- `/public/site-config`: `revalidate: 300`, `tags: ['site-config']`
- `/categories`: `revalidate: 300`, `tags: ['categories']`
- `/public/pages`: `revalidate: 300`, `tags: ['pages']`
- `/public/banners?placement=ANNOUNCEMENT_BAR`: `revalidate: 300`, `tags: ['banners']`
- Shell fetches use `Promise.allSettled` so a failure in one call degrades gracefully without crashing the layout.

## 2. Streaming & Fault Isolation (`<SectionBoundary>`)
Every data-driven page section is an independent async Server Component wrapped in `<SectionBoundary fallback={<MatchingSkeleton />}>` (`src/components/shared/section-boundary.tsx`):
- Combines React `<Suspense>` (independent streaming) + React ErrorBoundary (isolated failure with Retry button).
- One slow or failing section never blocks or crashes sibling sections.

## 3. Zero-CLS Skeleton Variants (`src/components/shared/skeletons.tsx`)
- `ProductCardSkeleton` (`aspect-[3/4]` image slot + title/price placeholders)
- `ProductRowSkeleton` (header + responsive 2/3/4-column grid)
- `BannerSkeleton` (`aspect-[16/7]` / `sm:aspect-[21/8]`)
- `CategoryStripSkeleton` (square category tiles)
- `TextBlockSkeleton` (CMS/prose lines)

## 4. Below-the-Fold & Heavy Client JS Deferral
- `<LazyOnView rootMargin="300px">` (`src/components/shared/lazy-on-view.tsx`) defers mounting below-the-fold client subtrees until near the viewport.
- Heavy client modules (Embla carousels, Mega-Menu panel content, Cart Drawer, Search Overlay) use `next/dynamic` or mount lazily on first open — never shipped in the initial above-the-fold bundle.
- Mega-menu uses the cached category tree fetched once in the shell; **no fetch-per-hover**.

## 5. Image Optimization (`src/lib/media/cloudinary.ts`)
- Exclusively `next/image` with explicit `sizes` and blur placeholder (`IMAGE_BLUR_PLACEHOLDER`).
- `priority` ONLY on the first Hero/LCP image; lazy loading for all other images.
- `buildCloudinaryUrl(src, { width })` applies `f_auto,q_auto,w_<width>` to `res.cloudinary.com` assets.

## 6. Motion & Client Query Rules
- Global `<MotionConfig reducedMotion="user">` (`src/providers/motion-provider.tsx`) honors OS `prefers-reduced-motion`.
- TanStack Query (`src/providers/query-provider.tsx`): `staleTime: 60s`, `refetchOnWindowFocus: false` for catalog, no retry on `4xx`. Search inputs debounce `300ms` and cancel stale requests via `AbortSignal`.

## 7. Per-Page Perf Reference (Dev Notes)
| Page | Cached in Shell (`300s`) | Streams via `<SectionBoundary>` | Page `revalidate` |
|---|---|---|---|
| `/` (Home) | site-config, categories, pages, announcement | Hero, Flash Sales, Category Strip, Featured, Curated Sections | `60s` |
| `/products` | Shell | Product grid (SSR dynamic) | `no-store` |
| `/products/[slug]` | Shell | Related products, Verified reviews | `60s` |
| `/categories/[slug]` | Shell | Category top banner, Filtered products | `120s` |
| `/pages/[slug]` | Shell | Page content blocks | `300s` |


## 8. Phase 3 Home Performance & Streaming Notes (Appended)
- **Measured Bundle Diff (Next.js 16.4.6 Turbopack `.next/static/chunks`):**
  - Phase 2 Baseline: `13 chunks`, `893.7 KB` total raw static JS.
  - Phase 3 Home: `17 chunks`, `943.0 KB` total raw static JS (`+49.3 KB` across 4 client islands: `HeroCarousel`, `CategoryIconStrip`, `FlashSaleCountdown`, and `next/dynamic`-loaded `ProductCarousel`).
- **LCP Optimization:** Slide 0 of `HeroCarousel` is the sole image with `priority` and `fetchPriority="high"` (`sizes="(max-width: 768px) 100vw, 1280px"`). All subsequent slides, secondary banners, and product cards are lazy-loaded.
- **Streaming & Below-the-Fold Isolation:** Hero, Category Strip, Flash Sale, and first 2 Dynamic Sections stream eagerly inside independent `<SectionBoundary>` wrappers; Sections 3+, Secondary Banners, and Featured Products mount lazily via `<LazyOnView rootMargin="300px">`.


## 9. Phase 4 Catalog Bundle & Streaming Notes (Appended)
- **Measured Per-Route Initial JS Gzip (`npm run bundle:report`):**
  - Shared root JS: `167.0 KB gzip` (`542.8 KB raw`).
  - Shell routes (`/track-order`, `/pages/[slug]`): `285.2 KB gzip` (root + global providers: Framer Motion, Redux Toolkit, TanStack Query, Sonner).
  - `/` (Home): `300.9 KB gzip` (`+5.0 KB` vs Phase 3 baseline `295.9 KB`).
  - `/products/[slug]`: `291.4 KB gzip` (`+6.2 KB` over shell — reviews SSR with 0 client JS, related products lazy-mounted via `LazyOnView`).
  - `/categories/[...slug]`, `/search`: `317.8 KB gzip` (`+32.6 KB` over shell for URL-driven `ListingControls` + mobile `Sheet` + `zod` param helpers).
  - `/sections/[slug]`: `316.8 KB gzip`.
- **Action Plan for `> 170 KB` Budget (Phase 7 Polish):** Because Next.js 16 + React 19 shared root alone is `167.0 KB gzip`, keeping route-specific JS deltas tiny (`< 35 KB`) is the primary lever; in Phase 7 we will audit dynamic-importing `MotionProvider`/devtools and omitting `ListingControls` from `/sections/[slug]`'s client graph when `showFilters={false}`.


---

## Phase 5 — Auth, Account & Track Order Loading Notes (Appended)
- **Private / Account Routes (`/account/*`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/track-order`):**
  - **Rendering:** Client-rendered (CSR) with TanStack Query via `browser-client` (`/api/proxy` + `/api/auth`).
  - **Caching:** Explicitly `Cache-Control: private, no-store`; never passed through `getCached()` or ISR.
  - **Auth Guard:** `AuthGuard` renders a dimension-matched skeleton (`data-testid="auth-guard-skeleton"`) while `status === 'loading'` and redirects anonymous users without flashing protected content.
  - **Realtime Socket:** `socket.io-client` is mounted ONLY inside authenticated `/account/orders` and `/account/orders/[id]` pages via `useOrderRealtime()`, never for guests, and disconnects cleanly on unmount/logout.


---

## Phase 6 — Cart, Checkout & Payment Loading & Caching Notes (Appended)
- **Root Layout Slimming:** `src/app/layout.tsx` mounts ONLY `ThemeProvider`. `AppProviders` (`StoreProvider` + `QueryProvider` + `AuthProvider` + `Toaster`) is scoped strictly to `(auth)`, `(account)`, `(checkout)`, and `/cart` (`QueryProvider`). Storefront `(shop)` pages use the ~2.5 KB zero-dependency `StorefrontAuthProvider` (native `fetch`, no `axios`/`redux`/`react-query`).
- **Lazy Islands:** `MiniCartDrawer`, `MobileCategoryDrawer`, and `ReviewSubmitForm` are dynamically imported (`next/dynamic(..., { ssr: false })`) so they never block initial storefront paint.
- **Zero Caching for Transactional Routes:** `/cart`, `/checkout`, `/checkout/:path*`, `/payment/:path*`, and `/order/:path*` are strictly CSR with `Cache-Control: private, no-store` (`next.config.ts`) and `robots: noindex`.
