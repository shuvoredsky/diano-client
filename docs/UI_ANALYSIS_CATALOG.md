# DIANO Storefront (`diano-client`) — Catalog & Product Detail Backend Fact-Finding & UI Plan

> **Evidence Scope:** Every endpoint, query parameter, response field, and limitation below is traced directly to `../diano-server/openapi.json` and `../diano-server/src/modules/{products,categories,reviews,sections}/*`. No fields or filters are invented.

---

## 1. Verified Backend Endpoints & Shapes

### 1.1 Categories (`GET /api/v1/categories`, `GET /api/v1/categories/{slug}`)
- **Source:** `../diano-server/src/modules/categories/categories.service.ts:354-425`
- **Tree (`GET /api/v1/categories`):** Returns active `CategoryTreeItem[]` with recursive `children`, `depth`, `id`, `name`, `slug`, `description`, `image`, `parentId`, `productCount` (`_count.products`), `isActive`.
- **Detail (`GET /api/v1/categories/{slug}`):** Returns active category with `ancestors` breadcrumbs and active direct `children`. Returns `404` if inactive or if any ancestor is inactive.
- **Path Resolution:** `/categories/[...slug]` walks the cached category tree (`getCachedCategories()`) segment-by-segment; any unknown or broken segment path calls `notFound()`.

### 1.2 Product Listing & Search (`GET /api/v1/products`)
- **Source:** `../diano-server/src/modules/products/products.validation.ts:186-226`, `products.service.ts:896-925`, `products.repository.ts:76-179`
- **Descendant Category Expansion:** **YES — natively supported!** `products.service.ts:902-907` calls `categoriesRepo.getDescendantIds(effectiveCategory)` and queries `categoryId: { in: [effectiveCategory, ...descendants] }`. Client resolves URL slug → `categoryId` via the cached tree (`GAP-C7` workaround) and passes a single `categoryId`.
- **Real Implemented Query Params:**
  - `page` (int `>= 1`, default `1`), `limit` (int `1..100`, default `20`; UI uses `limit=12` or `limit=20`).
  - `q` (search string, max `100` chars; matches `name`, `description`, `shortDescription` case-insensitively).
  - `categoryId` / `subcategoryId` (auto-expands descendants).
  - `minPrice` (`>= 0`), `maxPrice` (`>= 0`) — filters products having at least one active variant in price range (`products.repository.ts:120-131`).
  - `isFeatured` (`'true' | 'false'`).
  - `sortBy`: `'newest' | 'price_asc' | 'price_desc' | 'name_asc' | 'name_desc' | 'popular'` (default `'newest'`). Caveat: `price_asc`/`price_desc` sorts the current page's items in memory (`GAP-C22`).
- **Response Envelope:** `{ success: true, data: PublicProductDto[], meta: { page, limit, total, totalPages, hasNextPage, hasPrevPage } }`.
- **Parsed in Validation but NOT Implemented in Repository (Omitted from UI):**
  - `inStock` (`products.validation.ts:200` → ignored in `products.repository.ts:84-132`) → **`GAP-C19`** (do NOT ship a fake "In Stock Only" checkbox).
  - `attributes` (`products.validation.ts:195` → ignored in `products.repository.ts:84-132`) → **`GAP-C20`** (do NOT ship fake Size/Color sidebar filters).

### 1.3 Product Detail (`GET /api/v1/products/{slug}`)
- **Source:** `../diano-server/src/modules/products/products.types.ts:96-149`, `products.service.ts:930-955`
- **Fields:** `id`, `name`, `slug`, `description` (HTML or plain text — always sanitized via `sanitizeHtml()`), `shortDescription`, `category` (`id`, `name`, `slug`), `freeShipping`, `specialOffer`, `inventoryType` (`READY_STOCK | PRE_ORDER | MADE_TO_ORDER`), `specifications` (`Record<string, unknown>`), `pricing` (`mrp`, `sellingPrice`, `discountType`, `discountValue`, `discountAmount`), `metaTitle`, `metaDescription`, `variants[]` (`id`, `name`, `sku`, `barcode`, `price`, `compareAtPrice`, `attributes`, `isActive`), `images[]` (`id`, `slot`, `url`, `altText`, `isPrimary`, `sortOrder`, `variantId`), `tags[]`.
- **Variant Stock Caveat (`GAP-C21`):** `PublicVariantDto` exposes `isActive: boolean` (and optional `stock` if present in future) but does **not** expose numeric stock counts or low-stock thresholds. UI derives availability from `variant.isActive` (and optional `stock > 0` if present), without faking low-stock badges.

### 1.4 Related Products, Reviews & Sections
- **`GET /api/v1/products/{slug}/related`:** Returns `PublicProductDto[]` (`products.service.ts:960-968`).
- **`GET /api/v1/products/{slug}/reviews?page=&limit=&rating=`:** Returns `{ summary: { averageRating, totalReviews, distribution: { 1..5 } }, items: ReviewDto[], meta: { page, limit, total, totalPages } }` (`reviews.types.ts:36-57`, `reviews.controller.ts:62-92`).
- **`GET /api/v1/public/sections/{slug}/products?page=&limit=`:** Returns `{ section, items, total, page, limit }` (`sections.service.ts:477-507`); `404` if missing/inactive/outside schedule window.

---

## 2. Canonical URL Parameter Contract (`src/features/catalog/schemas/listing-params.ts`)

Only real backend params are accepted; invalid or out-of-range values fall back to defaults and defaults are omitted when building canonical URLs (stable param order: `q`, `minPrice`, `maxPrice`, `featured`, `sort`, `page`):

| URL Param | Backend Param | Validation | Default (Omitted) |
|---|---|---|---|
| `q` | `q` | trimmed string, `1..100` chars (search page) | `undefined` |
| `minPrice` | `minPrice` | non-negative Decimal string (`^\d+(\.\d{1,2})?$`) | `undefined` |
| `maxPrice` | `maxPrice` | non-negative Decimal string (`>= minPrice` if both set) | `undefined` |
| `featured` | `isFeatured` | `'true'` | `undefined` |
| `sort` | `sortBy` | `'newest' \| 'price_asc' \| 'price_desc' \| 'name_asc' \| 'name_desc' \| 'popular'` | `'newest'` |
| `page` | `page` | integer `>= 1` | `1` |

---

## 3. Page-by-Page Layout, Mobile-First & Dark Mode Plan

1. **`/categories/[...slug]` (`revalidate = 60`):**
   - Breadcrumbs from tree path → Category title + description → optional `CATEGORY_TOP` banner (`GET /public/banners?placement=CATEGORY_TOP`) → Subcategory pill strip (direct `children`) → Shared `ListingView` (desktop filter sidebar + mobile `Sheet` filter drawer with Apply/Clear, active filter chips, sort dropdown, 2/3/4-col product grid, URL-based pagination).
2. **`/search` (`dynamic`, `robots: noindex`):**
   - Validated `?q=` query (never reflected unescaped) → empty query shows friendly search prompt + top category links → non-empty query renders shared `ListingView` with `q` filter and Clear Filters / Browse Categories empty state.
3. **`/sections/[slug]` (`revalidate = 120`):**
   - Breadcrumbs → Section header (`name`, `description`) → Paginated product grid from `/public/sections/{slug}/products` → `404` (`notFound()`) if missing/inactive.
4. **`/products/[slug]` (`revalidate = 120`, `generateStaticParams` top 20 fail-soft, `dynamicParams = true`):**
   - Breadcrumbs from product category → 2-column layout (left: `ImageGallery` with priority first image + zoom; right: title, SKU, Decimal price block + discount %, stock badge, interactive `VariantSelector` client island, `QuantityStepper`, disabled `"Add to cart (Available soon)"` button + guest Wishlist link to `/login?returnTo=...`) → Sanitized description (`SafeHtml`) + real `specifications` table → Reviews summary + paginated read-only reviews list → Lazy-mounted (`LazyOnView`) Related Products carousel.
5. **SEO & Robots Rule:**
   - `/search`: `robots: { index: false, follow: true }`.
   - `/categories/[...slug]` and `/sections/[slug]`: indexable on canonical page 1 with no filters; `noindex, follow` when filtered (`minPrice`/`maxPrice`/`featured`/`sort !== 'newest'`) or `page > 1`.
   - JSON-LD via `serializeJsonLd()` (`src/lib/seo/json-ld.ts`): `BreadcrumbList` on category/section/product pages; `Product` (`name`, `image`, `sku`, `offers` BDT + `availability`, `aggregateRating` only when `totalReviews > 0`) on product pages.


---

## Phase 5 — PDP Reference Alignment Diff (`docs/references/gofullpage-shoppingzonebd-bd-product-womens-premium-flannel-long-blazer-with-side-pockets-HG1650PAW-2026-12-09-06_12_44.png`)

Compared against the live Product Detail page (`src/app/(shop)/products/[slug]/page.tsx`, `src/features/catalog/components/product-purchase-panel.tsx`, `src/features/catalog/components/related-products-section.tsx`):

| Area | Reference Pattern | Current DIANO PDP | Phase 5 Alignment Action (Real Data + Brand Tokens Only) |
| --- | --- | --- | --- |
| **SKU Copy Badge** | Inline `Code: <SKU>` with one-click Copy button | Added in Phase 5 Commit `h` | Kept (`data-testid="pdp-sku"` + Copy button with toast feedback). |
| **Description & Specifications** | Tabbed / scannable section with collapsible `"Show more"` for long descriptions | Side-by-side static prose + `<dl>` | Create `ProductDetailsTabs` (`src/features/catalog/components/product-details-tabs.tsx`) with accessible `tablist` (`Description`, `Specifications` when real specs exist, plus jump link to `#reviews`) and `"Show more / Show less"` toggle when sanitized HTML exceeds 420 chars. |
| **Sticky Mobile Purchase Bar** | Price + primary CTA reachable while scrolling on mobile | None | Add a lightweight `lg:hidden` sticky mobile bar inside `ProductPurchasePanel` docked above the mobile bottom nav (`bottom-16`), showing selected variant `PriceText` + honest disabled `"Add to cart — Available soon"` button (no duplicate quantity stepper). |
| **Omitted Blocks (GAPs)** | Size chart modal, WhatsApp order button, delivery charge estimator widget | Omitted | **Remain omitted** (no backend size-chart or WhatsApp CTA fields); checkout/shipping estimator arrives in Phase 6. |


---

## Phase 6 Sec 0.4 — Screenshot-Verified PDP Visual Alignment (`gofullpage-shoppingzonebd-bd-product-...png`)

Concrete visual inspection differences applied with real data and DIANO brand tokens:
1. **5/7 Split Layout (`products/[slug]/page.tsx`):** Switched desktop PDP grid from `lg:grid-cols-2` to `lg:grid-cols-12` (`lg:col-span-5` gallery with portrait main image + horizontal thumbs, `lg:col-span-7` elevated rounded info card).
2. **Info Column Order & Price Block (`product-purchase-panel.tsx`):** Tightened right-column vertical rhythm inside a single elevated `rounded-2xl border border-border bg-card p-6 sm:p-7` card: Title → inline `Code: <SKU> [Copy]` → clean prominent price & stock badges (removed heavy double-nested card box) → compact variant chips (`h-9 min-w-10 rounded-lg`) → inline `Quantity:` row → 2-column CTA bar (`Add to cart` + `Wishlist`) → integrated hairline-separated Description & Specifications tabs with `"Show more"` clamp.
3. **Related Products (`related-products-section.tsx`):** Centered editorial heading (`Related Products`) with brand underline + 5-column desktop grid (`lg:grid-cols-4 xl:grid-cols-5`) + full-width bottom CTA on cards + real `WishlistToggleButton`.
