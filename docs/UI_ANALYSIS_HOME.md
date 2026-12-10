# DIANO Storefront (`diano-client`) — Home Page UI & Backend Mapping Analysis

> **Reference Check:** `docs/references/home-reference.png` is not present in `diano-client/docs/references/` at Phase 3 start. This analysis uses the owner's structural layout description strictly as a **layout/rhythm reference only** — DIANO uses its own mint/forest editorial design system (`#DCEFE3`, `#F2FAF6`, `#15965F`, `#146B45`, `#172D26`), Hind Siliguri + Plus Jakarta Sans typography, and zero third-party logos, brand names, text, or assets.

---

## 1. Layout Rhythm & Block-by-Block Backend Mapping

| # | Reference Block | DIANO Implementation | Real Backend Endpoint & Verified Fields (`openapi.json` / `diano-server/src`) | Status |
|---|---|---|---|---|
| 1 | Top Utility Bar + Header + Category Nav | Already delivered in Phase 2 (`(shop)/layout.tsx`) | `GET /public/site-config`, `GET /categories`, `GET /public/banners?placement=ANNOUNCEMENT_BAR`, `GET /public/pages` | **LIVE (Shell)** |
| 2 | Full-Width Hero Banner | `HeroCarousel` (Embla client island, dots + arrows + swipe, autoplay disabled under `prefers-reduced-motion`, pause on hover/focus; `priority` ONLY on slide 0 for LCP; `isSafeUrl` on links; hidden if 0 banners) | `GET /api/v1/public/banners?placement=HOME_HERO` → `id`, `title`, `subtitle`, `desktopImage`, `mobileImage`, `altText`, `linkUrl`, `ctaText`, `sortOrder` | **SUPPORTED** |
| 3 | Circular Category Icon Strip | `CategoryIconStrip` (reuses shell's `React.cache()` category tree — zero duplicate fetch; circular image if `category.image` exists, else pastel monogram circle; horizontal scroll snap on mobile + desktop arrow buttons) | `GET /api/v1/categories` → `id`, `name`, `slug`, `image`, `children` | **SUPPORTED** |
| 4 | Flash Sale Strip | `FlashSaleStrip` (renders only when an active sale exists; client `FlashSaleCountdown` island checks `endsAt` in Asia/Dhaka-aware UTC epoch math, hides strip & calls `router.refresh()` once at zero) | `GET /api/v1/flash-sales` (`coupons.repository.ts:250-265`) → `id`, `title`, `description`, `startsAt`, `endsAt`, `isActive`, `items[]` (`variantId`, `discountPrice`, `stockLimit`, `soldCount`) | **PARTIAL (`GAP-C18`: items lack nested product name/slug/image; render promo strip + countdown + deal count without inventing product cards)** |
| 5 | Stacked Curated Product Sections | `HomeDynamicSections` iterating `/public/sections` sorted by `displayOrder` ASC (Order 1 first; respects nested `children` subsections). Each section = independent `<SectionBoundary>` + `SectionHeader` (`View all` → `/sections/[slug]`) + `ProductCarousel` (5 desktop / 3 tablet / 2 mobile). First 2 eager; rest wrapped in `<LazyOnView>`. Empty sections (0 products) skipped. | `GET /api/v1/public/sections` (`sections.service.ts:424-475`) + `GET /api/v1/public/sections/{slug}/products?page=1&limit=10` (`sections.repository.ts:299-328`) | **SUPPORTED** |
| 6 | Mid-Page Secondary Banners | `SecondaryBanners` rendered between curated sections (after 2nd section) if active banners exist; hidden if empty | `GET /api/v1/public/banners?placement=HOME_SECONDARY` | **SUPPORTED** |
| 7 | Featured Products Row | `FeaturedProductsSection` rendered after curated sections if non-empty | `GET /api/v1/products/featured?limit=10` (`products.service.ts:973-984`) → `PublicProductDto[]` | **SUPPORTED** |
| 8 | Brand Logo Strip | **OMITTED** (no fake brands) | No `/brands` endpoint in `openapi.json` | **GAP (`GAP-C14`)** |
| 9 | Customer Testimonials | **OMITTED** (no fake quotes) | Only per-product reviews exist; no store testimonials endpoint | **GAP (`GAP-C15`)** |
| 10 | Outlets / Store Locator List | **OMITTED** (single verified contact address stays in footer) | No `/outlets` endpoint (`GAP-C12`) | **GAP (`GAP-C12`)** |
| 11 | App Download Strip | **OMITTED** (no fake store badges) | No mobile app URLs in `site-config` | **GAP (`GAP-C16`)** |
| 12 | Newsletter Signup | **OMITTED** | No newsletter subscribe endpoint (`GAP-C11`) | **GAP (`GAP-C11`)** |

---

## 2. Mobile, Tablet, Desktop & Dark Mode Behavior

- **Responsive Breakpoints:**
  - `360px` (mobile): Hero `aspect-[16/9]` (uses `mobileImage` if present), Category strip horizontal scroll with `snap-x`, Product cards 2-up (`basis-1/2`) or carousel swipe, compact Flash Sale banner.
  - `768px` (tablet): Hero `aspect-[21/9]`, Category strip 6–8 visible, Product cards 3-up (`basis-1/3`).
  - `1280px` (desktop): Hero `aspect-[21/8]` (`max-w-7xl`), Category strip with prev/next arrows, Product cards 5-up (`lg:basis-1/5`) matching reference density.
- **Dark Mode (`html.dark`):**
  - Every card and banner uses semantic tokens (`bg-card`, `border-border`, `text-foreground`, `text-muted-foreground`).
  - Product and banner images include a subtle `dark:ring-1 dark:ring-white/10` / dark scrim on hero text overlays so bright images do not glare in dark mode and text maintains `>= 4.5:1` WCAG AA contrast.
- **ProductCard Action Policy (Phase 3):**
  - Links to `/products/[slug]` (`prefetch={false}` until Phase 4).
  - Wishlist heart slot renders a link to `/login?returnTo=/products/[slug]` for guests (auth wiring in Phase 5).
  - Quick-add is NOT faked — renders a clean `"View details"` link to `/products/[slug]` until Cart mutation wiring in Phase 6.

---

## 3. Feasibility & Streaming Summary

- **Feasible Now (100% Real Data):** Hero Carousel, Circular Category Strip, Flash Sale Banner + Dhaka Countdown, Dynamic Ordered Curated Sections (with nested child support), Secondary Promo Banners, Featured Products, Empty-Home fallback, SEO `generateMetadata` + JSON-LD (`Organization` + `WebSite` `SearchAction`).
- **Deferred / Omitted by Gap:** Brands strip (`GAP-C14`), Store testimonials (`GAP-C15`), App download (`GAP-C16`), Outlets (`GAP-C12`), Newsletter (`GAP-C11`), On-demand `/api/revalidate` webhook (`GAP-C17`), Flash sale per-item product cards (`GAP-C18`).


---

## 4. Phase 4 Contrast Audit (Appended)

Audited all `text-primary`, `bg-primary`, and `text-primary-foreground` usages across `src/app/`, `src/components/`, and `src/features/`:

| Token Pair | Light Mode Hex | Light Ratio | Dark Mode Hex | Dark Ratio | Result |
|---|---|---:|---|---:|---|
| `text-primary-foreground` on `bg-primary` | `#ffffff` on `#146b45` (fixed from `#15965f` 3.77:1) | **6.40:1** | `#07130f` on `#1dbf7a` | **8.55:1** | **PASS (AA/AAA)** |
| `text-primary` on `bg-background` | `#146b45` on `#f2faf6` | **6.07:1** | `#1dbf7a` on `#0b1612` | **8.21:1** | **PASS (AA/AAA)** |
| `text-white` on `bg-forest` | `#ffffff` on `#146b45` | **6.40:1** | `#ffffff` on `#146b45` | **6.40:1** | **PASS (AA)** |
| `text-forest dark:text-primary` on `bg-card` | `#146b45` on `#ffffff` | **6.40:1** | `#1dbf7a` on `#11221d` | **7.02:1** | **PASS (AA/AAA)** |


---

## Phase 5 — Reference Alignment Diff (`docs/references/gofullpage-shoppingzonebd-bd-2026-12-07-12_07_41.png`)

Compared against the live Home storefront (`src/app/(shop)/page.tsx`, `src/components/shared/section-header.tsx`, `src/components/shared/product-card.tsx`, `src/features/home/components/home-product-row.tsx`):

| Area | Reference Pattern | Current DIANO Home | Phase 5 Alignment Action (Real Data + Brand Tokens Only) |
| --- | --- | --- | --- |
| **Section Header** | Bold left title with subtle brand accent rule + bordered pill `"View All"` button on right | Plain title + bare text link | Add subtle `h-0.5 w-10 bg-primary` brand accent bar under title and crisp bordered pill `"View all"` link (`border-border hover:border-primary hover:bg-mint/60`) in `SectionHeader`. |
| **Product Card Rhythm** | Clean card border, subtle lift on hover, consistent bottom action bar | Card with inline right-aligned action next to price | Upgrade `ProductCard` with a crisp `hover:border-primary/40 hover:shadow-md` lift, clean price row, and dedicated bottom action row (`border-t border-border/60 pt-2.5`) when `quickAddSlot` is provided so `"View details"` spans cleanly across cards. |
| **Dynamic Ordered Sections, Streaming, LCP, Skeletons** | Stacked horizontal rows | Independent `SectionBoundary` + `ProductRowSkeleton` + `LazyOnView` + LCP priority on Hero slide 0 | **Preserved 100%** (no regressions to streaming, CLS, or LCP). |
| **Omitted Blocks (GAPs)** | Brands strip, testimonials, outlets, app download, newsletter | Omitted | **Remain omitted** (`GAP-C14`..`GAP-C18`); no hardcoded or fake blocks. |


---

## Phase 6 Sec 0.4 — Screenshot-Verified Visual Alignment (`gofullpage-shoppingzonebd-bd-2026-12-07-12_07_41.png`)

Concrete visual inspection differences applied with real data and DIANO brand tokens:
1. **Section Header Typography & Rhythm (`section-header.tsx`):** Upgraded heading to crisp uppercase editorial tracking (`text-base sm:text-lg font-extrabold uppercase tracking-wide`) with bottom hairline border and subtle right-aligned bordered pill `"View all →"`.
2. **Product Card Anatomy (`product-card.tsx`, `home-product-row.tsx`):** Fixed 2-line title minimum height (`min-h-[2.4rem] text-[13px] leading-snug`) so prices align horizontally across all 5-column rows; full-width primary-tinted bottom CTA bar (`h-9 w-full justify-center rounded-lg bg-primary/10 text-forest hover:bg-primary hover:text-primary-foreground dark:bg-primary/15 dark:text-primary dark:hover:bg-primary dark:hover:text-primary-foreground`) matching the reference's crisp bottom action strip while staying 100% on DIANO mint brand tokens.
3. **Preserved:** Dynamic ordered sections, streaming `SectionBoundary`, zero-CLS skeletons, hero slide-0 LCP `priority`, and omitted GAP blocks (`GAP-C14..18`).
