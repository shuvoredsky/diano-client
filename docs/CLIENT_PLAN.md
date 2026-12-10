# DIANO Customer Storefront (`diano-client`) — Master Architecture & Implementation Plan

> **Phase 0 Plan** — Every API endpoint, payload field, header, cookie, and event in this document is verified against `../diano-server/openapi.json` (278 total operations) and `../diano-server/src/**` source files. No endpoints or fields are invented. All backend limitations are tracked in [`BACKEND_GAPS.md`](./BACKEND_GAPS.md).

---

## 1. Overview & Goals

`diano-client` is the public customer-facing e-commerce storefront for **DIANO** (Bangladesh-first apparel & lifestyle brand, BDT `৳`, `Asia/Dhaka` timezone).

### Core Goals
- **Tech Stack:** Next.js 16 App Router, React 19, TypeScript (`strict: true`), Tailwind CSS 4, `shadcn/ui`, Framer Motion (honoring `prefers-reduced-motion`), `next-themes` (light + dark mode, system default + toggle, zero theme flash).
- **SEO & Speed First:** SSR/ISR for public catalog/content pages (`/`, `/categories/[slug]`, `/products`, `/products/[slug]`, `/sections/[slug]`, `/pages/[slug]`, `/flash-sales`); CSR for interactive private/session pages (`/cart`, `/checkout`, `/account/*`, `/payment/result`).
- **12+ Production Features:** Full storefront lifecycle — Home (hero banners, sections, featured, flash sales), Category tree & mega-menu, Catalog search/filter/sort/pagination, Product detail (variants, images, specs, related, verified reviews), Flash Sales, Cart (guest + auth + merge + live validation), Wishlist (auth), Multi-step Checkout (guest + auth, district shipping fee, coupons, `Idempotency-Key`), Payments (`SSLCOMMERZ` + `COD` only, server-verified), Account (profile, addresses, orders, PDF invoice, returns, consents, GDPR export/delete, notifications), CMS Static Pages, Live Socket.IO order/payment updates, and AI-ready extension seams (Phase 8).
- **Zero Dummy Data:** 100% live data from `diano-server`; every screen implements explicit Loading (skeleton), Empty, and Error (retry) states.
- **Quality & Testing:** Vitest unit/component tests per feature + Playwright E2E critical flows with mocked API responses under `tests/e2e/`.

---

## 2. Server Capabilities vs Admin Reusable Patterns

### A. What `diano-server` Provides (Customer & Public Surface)

| Domain | Endpoints Count | Key Verified Capabilities (`../diano-server/openapi.json` & `src/modules/**`) |
|---|---:|---|
| **Auth** | 13 | Register (email required, phone optional), Customer login (email+password; rejects admin roles), Refresh (rotating HttpOnly `diano_refresh_token`), Logout, Logout-all, `/auth/me` (GET/PATCH), Forgot/Reset password (email), Verify email, OTP send/verify (email-only currently; see `GAP-C1`), Change password, Login history |
| **Customer Profile & Addresses** | 10 | `/customers/me/profile` (GET/PATCH), `/customers/me/addresses` (GET/POST/PATCH/DELETE, max 10, default switch), `/customers/me/consents` (GET/PATCH), `/customers/me/data-export`, `/customers/me/delete-account` |
| **Catalog: Categories** | 2 | `GET /categories` (active hierarchy tree + counts), `GET /categories/{slug}` (detail + breadcrumbs + active children) |
| **Catalog: Products** | 4 | `GET /products` (paginated search/filter/sort), `GET /products/featured`, `GET /products/{slug}` (variants, images, specs), `GET /products/{slug}/related` |
| **Sections** | 2 | `GET /public/sections` (active scheduled tree), `GET /public/sections/{slug}/products` (paginated active products) |
| **Banners** | 1 | `GET /public/banners?placement=...` (`HOME_HERO`, `HOME_SECONDARY`, `CATEGORY_TOP`, `ANNOUNCEMENT_BAR`, `POPUP`) |
| **CMS Pages** | 2 | `GET /public/pages` (nav list), `GET /public/pages/{slug}` (published content blocks) |
| **Site Config** | 1 | `GET /public/site-config` (storeName, tagline, logo, favicon, phone, email, address, socialLinks, seoDefaults, contact) |
| **Flash Sales** | 1 | `GET /flash-sales` (active public flash sales + discounted variant items) |
| **Shipping** | 1 | `GET /shipping/methods` (available delivery methods & fee calculation by district) |
| **Cart** | 7 | `GET /cart`, `DELETE /cart`, `POST /cart/items`, `PATCH /cart/items/{variantId}`, `DELETE /cart/items/{variantId}`, `POST /cart/merge` (auth), `POST /cart/validate`. Guest via `diano_cart_token` HttpOnly cookie + `x-cart-token` header |
| **Wishlist** | 4 | `GET /wishlist`, `POST /wishlist/items`, `DELETE /wishlist/items/{variantId}`, `POST /wishlist/items/{variantId}/move-to-cart` (all AUTH) |
| **Checkout & Coupons** | 9 | `POST /checkout/sessions`, `GET /checkout/sessions/{id}`, `PATCH .../customer-info`, `.../shipping-info`, `.../delivery-method`, `.../payment-method`, `POST/DELETE .../coupon`, `POST .../events`. Guest via `diano_checkout_secret` cookie + `x-checkout-secret` header |
| **Orders** | 6 | `POST /orders` (`optionalAuthenticate`, `Idempotency-Key` header required), `GET /orders` (auth), `POST /orders/track` (public rate-limited), `GET /orders/{id}` (auth), `POST /orders/{id}/cancel` (auth, PENDING COD), `GET /orders/{id}/invoice` (auth, PDF stream) |
| **Payments** | 6 | `POST /payments/initiate` (`optionalAuthenticate`), `GET /payments/{orderId}/status` (`optionalAuthenticate`), plus 4 public SSLCOMMERZ server callbacks (`success`, `fail`, `cancel`, `ipn`) redirecting to `${FRONTEND_URL}/payment/result` |
| **Returns** | 3 | `GET /reasons` (public), `POST /orders/{id}/returns` (auth, 7-day delivered window), `GET /orders/returns/my` (auth) |
| **Reviews** | 2 | `GET /products/{slug}/reviews` (public paginated + rating summary), `POST /products/{slug}/reviews` (auth, verified delivered purchase) |
| **Notifications** | 6 | `GET /notifications`, `PATCH /notifications/{id}/read`, `PATCH /notifications/read-all`, `GET/PATCH /notifications/preferences` (all auth), `GET /notifications/unsubscribe` (public signed token) |
| **Health** | 3 | `GET /health`, `GET /api/v1/health`, `GET /api/v1/ready` |
| **Socket.IO** | 2 customer events | Authenticated JWT handshake (`socket.server.ts:49-98`), auto-joins `user:${userId}` (`socket.server.ts:111`), emits `order:status` (`socket.server.ts:188-202`) & `payment:status` (`socket.server.ts:204-218`) |

### B. What `diano-admin` Provides (Reuse vs Do NOT Copy)

| Reusable Pattern (Copy & Adapt for Customer Portal) | Source in `../diano-admin` | Must NOT Copy (Admin-Only) |
|---|---|---|
| Same-origin BFF auth route handler (`/api/auth/[...action]`) with strict allowlist + CSRF `Origin`/`Sec-Fetch-Site` check | `src/app/api/auth/[...action]/route.ts:1-222` (adapt allowlist to `login`, `register`, `refresh`, `logout`, `logout-all`, `me`) | `admin/login` BFF action, `src/constants/permissions.ts`, `src/lib/permissions/permission-guard.ts`, `src/lib/auth/default-route.ts` |
| Axios browser client with in-memory access token, single-flight 401 refresh queue, `BroadcastChannel` multi-tab sync, `navigator.locks`, `ApiClientError` normalization | `src/lib/api/browser-client.ts:1-269`, `src/lib/api/api-error.ts`, `src/lib/auth/token-store.ts`, `src/lib/auth/auth-events.ts` | Admin RBAC `AuthGate` / `Forbidden403` / `PermissionGate` |
| Safe `returnTo` open-redirect sanitizer | `src/lib/auth/proxy-guard.ts` (adapt default fallback to `/` or `/account`) | Admin dashboard routes (`/admin/*`), sidebar `nav-config.ts` |
| `MoneyText` (BDT `৳`, Decimal string formatting, no float math) & `DateText` (`Asia/Dhaka` via `date-fns-tz`) | `src/components/shared/money-text.tsx:1-78`, `src/components/shared/date-text.tsx:1-79` | Recharts analytics, CSV/Excel report exports, staff/roles/inventory/PO/fraud/audit-log features |
| Security utilities: DOMPurify HTML sanitizer, safe URL validator, CSP & security headers (`next.config.ts`) | `src/lib/validations/html-sanitizer.ts`, `src/lib/validations/link-safety.ts`, `next.config.ts:1-108` | Local `/uploads` proxy if only Cloudinary is used (keep dev fallback rewrite) |
| Brand design tokens (mint palette + pastels + dark mode CSS variables) | `src/styles/theme.css:1-106` | Admin-dense data-table toolbar styles |
| OpenAPI type generator script + Vitest/Playwright configs | `scripts/generate-api-types.mjs:1-43`, `playwright.config.ts:1-33` (port `3000` for client) | Admin E2E specs |

---

## 3. Sitemap, Route Groups & Rendering Strategy

| Route | Route Group | Rendering | Revalidation / Caching Strategy | Auth |
|---|---|---|---|---|
| `/` | `(shop)` | **ISR** | `revalidate = 60` + tag `home`, `banners`, `sections`, `flash-sales`, `site-config` | Public |
| `/products` | `(shop)` | **SSR** (dynamic `searchParams`) | `cache: 'no-store'` or short 30s CDN cache for canonical queries; TanStack Query hydration | Public |
| `/products/[slug]` | `(shop)` | **ISR** | `revalidate = 60` + tag `product:${slug}`; reviews & live stock hydrated via TanStack Query | Public |
| `/categories` & `/categories/[slug]` | `(shop)` | **ISR** | `revalidate = 120` + tag `categories`, `category:${slug}` | Public |
| `/sections/[slug]` | `(shop)` | **ISR** | `revalidate = 60` + tag `section:${slug}` | Public |
| `/flash-sales` | `(shop)` | **ISR** | `revalidate = 30` (time-sensitive countdowns) + client countdown timer | Public |
| `/pages/[slug]` | `(shop)` | **ISR** | `revalidate = 300` + tag `page:${slug}` (Privacy, Terms, Return Policy, About Us) | Public |
| `/search` | `(shop)` | **SSR** | Dynamic `searchParams.q`, debounced CSR refinement | Public |
| `/cart` | `(checkout)` | **CSR** | `staleTime: 0` (live server pricing & stock validation via `/cart/validate`) | Guest or Auth |
| `/checkout` | `(checkout)` | **CSR** | Multi-step session backed by `/checkout/sessions/*`; `Idempotency-Key` on submit | Guest or Auth |
| `/payment/result` | `(checkout)` | **CSR** | Re-verifies payment via `GET /payments/:orderId/status` (never trusts URL `?status=`) | Guest or Auth |
| `/order-confirmation/[orderId]` | `(checkout)` | **CSR** | Displays confirmed COD/SSLCommerz order summary & next actions | Guest or Auth |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | `(auth)` | **CSR** | Redirects authenticated users to sanitized `returnTo` (default `/account`) | Public (guest-only) |
| `/account` | `(account)` | **CSR** (Protected) | Overview: profile summary, recent orders, quick links | **Auth Required** |
| `/account/orders` & `/account/orders/[id]` | `(account)` | **CSR** (Protected) | Order history, live Socket.IO status updates, cancel PENDING COD, PDF invoice, return request | **Auth Required** |
| `/account/returns` | `(account)` | **CSR** (Protected) | Customer return requests & status tracking | **Auth Required** |
| `/account/wishlist` | `(account)` | **CSR** (Protected) | Saved items + one-click move to cart | **Auth Required** |
| `/account/addresses` | `(account)` | **CSR** (Protected) | Saved shipping/billing addresses (max 10, default toggle) | **Auth Required** |
| `/account/profile` | `(account)` | **CSR** (Protected) | Profile edit, password change, login history, consents, data export, delete account | **Auth Required** |
| `/account/notifications` | `(account)` | **CSR** (Protected) | In-app notifications list, mark read / read-all, channel preferences | **Auth Required** |
| `/unsubscribe` | `(shop)` | **CSR** | Calls `GET /api/v1/notifications/unsubscribe?token=...&channel=...` | Public |

> **On-Demand Revalidation Idea (Post-Phase 7):** Expose a secret-protected `POST /api/revalidate` route in `diano-client` accepting `{ tags: string[], paths: string[] }` so `diano-server` webhooks can bust ISR cache immediately when an admin edits a product, banner, section, or page.

---

## 4. Endpoint-to-Page Map

| Page / Layout | Verified Endpoints (`openapi.json`) | Key Fields Used |
|---|---|---|
| **Global Shell (Header, Footer, Branding)** | `GET /api/v1/public/site-config`, `GET /api/v1/categories`, `GET /api/v1/public/pages`, `GET /api/v1/public/banners?placement=ANNOUNCEMENT_BAR`, `GET /api/v1/cart` | `storeName`, `logo`, `favicon`, `socialLinks`, `contact`, category tree (`id, name, slug, children`), nav pages (`slug, title, type`), cart `itemCount` |
| **Home (`/`)** | `GET /api/v1/public/banners?placement=HOME_HERO`, `GET /api/v1/public/banners?placement=HOME_SECONDARY`, `GET /api/v1/public/banners?placement=POPUP`, `GET /api/v1/public/sections`, `GET /api/v1/public/sections/{slug}/products`, `GET /api/v1/products/featured`, `GET /api/v1/flash-sales` | `desktopImage`, `mobileImage`, `title`, `subtitle`, `linkUrl`, `ctaText`, section `name, slug`, product `id, name, slug, primaryImage, price, mrp`, flash sale `endsAt, items[].discountPrice` |
| **Catalog (`/products`, `/search`)** | `GET /api/v1/products?page&limit&q&categoryId&minPrice&maxPrice&inStock&isFeatured&sortBy`, `GET /api/v1/categories` | `data[]`, `meta.pagination` (`page, limit, totalItems, totalPages, hasNextPage`), `sortBy` (`newest, price_asc, price_desc, name_asc, name_desc, popular`) |
| **Category (`/categories/[slug]`)** | `GET /api/v1/categories/{slug}`, `GET /api/v1/products?categoryId=...`, `GET /api/v1/public/banners?placement=CATEGORY_TOP` | `breadcrumbs[]`, `children[]`, `name`, `description`, `image`, filtered products |
| **Section (`/sections/[slug]`)** | `GET /api/v1/public/sections`, `GET /api/v1/public/sections/{slug}/products?page&limit` | Section header + paginated active products |
| **Product Detail (`/products/[slug]`)** | `GET /api/v1/products/{slug}`, `GET /api/v1/products/{slug}/related`, `GET /api/v1/products/{slug}/reviews`, `POST /api/v1/products/{slug}/reviews` (auth), `POST /api/v1/cart/items`, `POST /api/v1/wishlist/items` (auth) | `name`, `description`, `specifications`, `images[]` (thumbnail/backview/gallery), `variants[]` (`id, sku, name, price, compareAtPrice, attributes, availableStock`), `reviews[]`, rating distribution |
| **Flash Sales (`/flash-sales`)** | `GET /api/v1/flash-sales`, `POST /api/v1/cart/items` | `title`, `description`, `startsAt`, `endsAt`, `items[]` (`variantId, discountPrice, stockLimit, soldCount`) |
| **Static Page (`/pages/[slug]`)** | `GET /api/v1/public/pages/{slug}` | `title`, `type`, `content[]` (`heading`, `richText`, `image`, `list`, `faq`, `cta`, `banner-ref`), `metaTitle`, `metaDescription`, `ogImage` |
| **Cart (`/cart` & Cart Drawer)** | `GET /api/v1/cart`, `POST /api/v1/cart/items`, `PATCH /api/v1/cart/items/{variantId}`, `DELETE /api/v1/cart/items/{variantId}`, `DELETE /api/v1/cart`, `POST /api/v1/cart/validate`, `POST /api/v1/cart/merge` | `items[]` (`variantId, quantity, unitPrice, lineTotal`), `subtotal`, `priceChanged`, `unavailableItems` |
| **Checkout (`/checkout`)** | `POST /api/v1/checkout/sessions`, `GET /api/v1/checkout/sessions/{id}`, `PATCH .../customer-info`, `PATCH .../shipping-info`, `PATCH .../delivery-method`, `PATCH .../payment-method`, `POST/DELETE .../coupon`, `POST .../events`, `GET /api/v1/shipping/methods`, `GET /api/v1/customers/me/addresses` (auth), `POST /api/v1/orders` (`Idempotency-Key`), `POST /api/v1/payments/initiate` | `sessionId`, `customerInfo`, `shippingInfo`, `shippingFee`, `discountAmount`, `totalAmount`, `paymentProvider` (`COD` \| `SSLCOMMERZ`), `gatewayUrl` |
| **Payment Result (`/payment/result`)** | `GET /api/v1/payments/{orderId}/status` | `status` (`COMPLETED`, `PENDING`, `FAILED`, `CANCELLED`), `orderNumber`, `amount` |
| **Auth Pages (`/login`, `/register`, ...)** | BFF `/api/auth/{login,register,refresh,logout,logout-all,me}`, `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`, `POST /api/v1/auth/verify-email`, `POST /api/v1/cart/merge` | `user`, `accessToken`, `diano_refresh_token` HttpOnly cookie |
| **Account (`/account/*`)** | `GET/PATCH /api/v1/customers/me/profile`, `GET/POST/PATCH/DELETE /api/v1/customers/me/addresses*`, `GET/PATCH /api/v1/customers/me/consents`, `GET /api/v1/customers/me/data-export`, `POST /api/v1/customers/me/delete-account`, `POST /api/v1/auth/change-password`, `GET /api/v1/auth/login-history`, `GET /api/v1/orders`, `GET /api/v1/orders/{id}`, `POST /api/v1/orders/{id}/cancel`, `GET /api/v1/orders/{id}/invoice`, `GET /api/v1/reasons`, `POST /api/v1/orders/{id}/returns`, `GET /api/v1/orders/returns/my`, `GET/POST/DELETE /api/v1/wishlist*`, `GET/PATCH /api/v1/notifications*` | Full customer self-service fields; Socket.IO `order:status` & `payment:status` |

---

## 5. Feature List & Backend Support Matrix (14 Features)

| # | Feature | Backend Support | Notes / Gap Reference |
|---:|---|---|---|
| 1 | **Dynamic Store Branding, Announcement Bar & CMS Pages** | **SUPPORTED** | `/public/site-config`, `/public/banners`, `/public/pages*` |
| 2 | **Storefront Home (Hero Carousel, Curated Sections, Featured, Flash Sales)** | **SUPPORTED** | `/public/banners`, `/public/sections*`, `/products/featured`, `/flash-sales` |
| 3 | **Category Mega-Menu & Category Landing Pages** | **SUPPORTED** | `/categories`, `/categories/{slug}`, `CATEGORY_TOP` banners |
| 4 | **Catalog Listing, Search, Price/Stock Filters & Sorting** | **PARTIAL** | Core search/category/price/stock/sort works; no search autocomplete endpoint (`GAP-C6`) and `categoryId` filter expects ID not slug (`GAP-C7`) |
| 5 | **Product Detail Page (Variants, Gallery Slots, Specs, Related)** | **SUPPORTED** | `/products/{slug}`, `/products/{slug}/related` |
| 6 | **Verified Product Reviews & Ratings** | **SUPPORTED** | `GET/POST /products/{slug}/reviews` (login + delivered purchase required) |
| 7 | **Guest & Authenticated Cart + Login Merge + Live Validation** | **SUPPORTED** | `/cart*`, `diano_cart_token` cookie + `x-cart-token` header |
| 8 | **Wishlist & Move-to-Cart (Auth Required)** | **SUPPORTED** | `/wishlist*` |
| 9 | **Multi-Step Checkout, District Shipping Fee & Coupons** | **PARTIAL** | Full checkout session + coupons + `GET /shipping/methods` supported; no public districts/areas lookup list (`GAP-C4`) |
| 10 | **Payments: Cash on Delivery (COD) & SSLCOMMERZ** | **PARTIAL** | Authenticated COD & SSLCOMMERZ fully supported; guest `GET /payments/:orderId/status` reads `x-guest-token` header which is missing from CORS `allowedHeaders` (`GAP-C3`) |
| 11 | **Customer Auth (Email OR Phone Registration/Login, Verification, Reset)** | **GAP / PARTIAL** | Email+password login/register/verify/reset is **SUPPORTED**; **Phone-only register/login, SMS OTP delivery, and OTP-based session issuance are NOT supported** (`GAP-C1`, `GAP-C2`) |
| 12 | **Account Hub (Profile, Addresses, Consents, Password, GDPR Export/Delete)** | **SUPPORTED** | `/customers/me/*`, `/auth/change-password`, `/auth/login-history` |
| 13 | **Order History, Live Tracking, Cancel COD, PDF Invoice & Returns** | **SUPPORTED** | `/orders*`, `/reasons`, `/orders/{id}/returns`, `/orders/returns/my`, Socket.IO `order:status` |
| 14 | **In-App Notifications & Unsubscribe** | **PARTIAL** | REST endpoints supported; Socket.IO does not yet emit `notification:new` to `user:${userId}` (`GAP-C5`) |

---

## 6. Auth Design (Email OR Phone Flow, BFF, Guest vs User)

### Verified Backend Reality
- `prisma/schema.prisma:265-274`: `User.email` is **non-nullable** (`String @unique`); `User.phone` is optional (`String? @unique`).
- `auth.validation.ts:4-25`: `registerSchema` requires `email` + `name` + strong `password` (`phone` optional BD regex); `loginSchema` requires `email` + `password`.
- `auth.service.ts:422-453`: `POST /auth/otp/send` dispatches OTP via **email only** (`emailSvc.sendOtpEmail`); `POST /auth/otp/verify` returns `void` (does **not** issue JWT/session).
- `auth.service.ts:172-210`: `POST /auth/login` strictly blocks admin/staff roles (portal separation).

### Storefront Auth Strategy
1. **Immediate Working Flow (Phase 5):**
   - **Login & Register UI** includes an explicit **Email / Phone** mode toggle designed cleanly for both flows:
     - **Email tab (Live immediately):** Full Register (`name`, `email`, optional `phone`, `password`), Login (`email`, `password`), Email Verification (`/verify-email?token=...`), Forgot Password (`/forgot-password`), Reset Password (`/reset-password?token=...`).
     - **Phone tab (Feature-flagged behind `NEXT_PUBLIC_ENABLE_PHONE_AUTH=false` until `GAP-C1`/`GAP-C2` land):** Clearly shows a helpful notice ("Phone sign-in coming soon — sign in with Email or add your phone during registration") OR activates seamlessly once backend adds phone login + SMS OTP.
2. **Same-Origin BFF (`/api/auth/[...action]`):**
   - Allowlist: `login` (`POST`), `register` (`POST`), `refresh` (`POST`), `logout` (`POST`), `logout-all` (`POST`), `me` (`GET`, `PATCH`).
   - Enforces `Sec-Fetch-Site !== 'cross-site'` and `Origin === Host` CSRF protection on all mutations.
   - Relays `diano_refresh_token` onto the storefront origin as `HttpOnly; SameSite=Lax; Path=/` (`Secure` in prod).
3. **Token Handling & Multi-Tab Sync:**
   - Access token stored **in memory only** (`src/lib/auth/token-store.ts`), never `localStorage`/`sessionStorage`.
   - Axios 401 interceptor runs single-flight refresh via `/api/auth/refresh` protected by `navigator.locks` + `BroadcastChannel('diano_client_auth_sync')`.
4. **Guest → User Seamless Transition:**
   - Immediately after login/register succeeds, if a guest cart token (`diano_cart_token` / `x-cart-token`) exists, client calls `POST /api/v1/cart/merge` and invalidates `['cart']` query.
5. **Protected Routes:**
   - `/account/*` (including `/account/wishlist`, `/account/orders`, `/account/returns`, `/account/addresses`, `/account/profile`, `/account/notifications`) guarded by Next.js middleware/proxy + client `CustomerAuthGate` redirecting to `/login?returnTo=<sanitizedPath>`.
   - Wishlist heart button & "Write a Review" button on public pages prompt `/login?returnTo=<currentPath>` when unauthenticated.

---

## 7. Folder Structure, Naming, Import & File-Size Rules

```text
diano-client/
├── docs/
│   ├── CLIENT_PLAN.md
│   ├── BACKEND_GAPS.md
│   └── PROJECT_PROGRESS.md
├── scripts/
│   └── generate-api-types.mjs
├── src/
│   ├── app/
│   │   ├── (shop)/
│   │   │   ├── layout.tsx               # Header, AnnouncementBar, MegaMenu, Footer, CartDrawer
│   │   │   ├── page.tsx                 # Home (ISR)
│   │   │   ├── products/
│   │   │   │   ├── page.tsx             # Catalog Listing (SSR)
│   │   │   │   └── [slug]/page.tsx      # Product Detail (ISR)
│   │   │   ├── categories/
│   │   │   │   ├── page.tsx             # All Categories (ISR)
│   │   │   │   └── [slug]/page.tsx      # Category Landing (ISR)
│   │   │   ├── sections/[slug]/page.tsx # Curated Section (ISR)
│   │   │   ├── flash-sales/page.tsx     # Flash Sales (ISR)
│   │   │   ├── pages/[slug]/page.tsx    # CMS Static Pages (ISR)
│   │   │   ├── search/page.tsx          # Search Results (SSR)
│   │   │   └── unsubscribe/page.tsx     # One-click Notification Unsubscribe (CSR)
│   │   ├── (auth)/
│   │   │   ├── layout.tsx               # Clean centered brand auth shell
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx
│   │   │   ├── forgot-password/page.tsx
│   │   │   ├── reset-password/page.tsx
│   │   │   └── verify-email/page.tsx
│   │   ├── (checkout)/
│   │   │   ├── layout.tsx               # Focused distraction-free checkout header
│   │   │   ├── cart/page.tsx
│   │   │   ├── checkout/page.tsx
│   │   │   ├── payment/result/page.tsx
│   │   │   └── order-confirmation/[orderId]/page.tsx
│   │   ├── (account)/
│   │   │   ├── layout.tsx               # Protected CustomerAuthGate + Account Sidebar
│   │   │   └── account/
│   │   │       ├── page.tsx             # Account Overview
│   │   │       ├── orders/
│   │   │       │   ├── page.tsx
│   │   │       │   └── [id]/page.tsx
│   │   │       ├── returns/page.tsx
│   │   │       ├── wishlist/page.tsx
│   │   │       ├── addresses/page.tsx
│   │   │       ├── profile/page.tsx
│   │   │       └── notifications/page.tsx
│   │   ├── api/
│   │   │   ├── auth/[...action]/route.ts
│   │   │   └── health/route.ts
│   │   ├── layout.tsx                   # Root HTML, fonts, ThemeProvider, AppProviders
│   │   ├── globals.css
│   │   ├── error.tsx
│   │   ├── not-found.tsx
│   │   └── robots.ts / sitemap.ts
│   ├── components/
│   │   ├── ui/                          # shadcn/ui primitives (Button, Input, Dialog, Sheet, Badge, Skeleton...)
│   │   ├── shared/                      # MoneyText, DateText, ProductCard, RatingStars, SafeHtml, EmptyState, ErrorState
│   │   ├── layout/                      # Header, AnnouncementBar, CategoryNav, MobileDrawer, Footer, ThemeToggle
│   │   └── providers/                   # AppProviders (Query, Redux, Theme, SessionBootstrap, Toaster)
│   ├── features/
│   │   ├── auth/                        # { api, hooks, components, schemas, types }
│   │   ├── home/                        # { api, hooks, components, types }
│   │   ├── catalog/                     # { api, hooks, components, schemas, types }
│   │   ├── cart/                        # { api, hooks, components, schemas, types }
│   │   ├── wishlist/                    # { api, hooks, components, types }
│   │   ├── checkout/                    # { api, hooks, components, schemas, types }
│   │   ├── orders/                      # { api, hooks, components, schemas, types }
│   │   ├── returns/                     # { api, hooks, components, schemas, types }
│   │   ├── reviews/                     # { api, hooks, components, schemas, types }
│   │   ├── account/                     # { api, hooks, components, schemas, types }
│   │   ├── cms/                         # { api, hooks, components, types }
│   │   ├── notifications/               # { api, hooks, components, types }
│   │   └── ai/                          # Phase 8 extension seams (interfaces/placeholders only)
│   ├── lib/
│   │   ├── api/                         # browser-client.ts, server-client.ts, api-error.ts, schema.d.ts
│   │   ├── auth/                        # token-store.ts, auth-events.ts, proxy-guard.ts
│   │   ├── query/                       # query-client.ts, hydration.ts
│   │   ├── socket/                      # socket-client.ts
│   │   ├── validations/                 # common.schema.ts (BD phone, password), html-sanitizer.ts, link-safety.ts
│   │   └── utils/                       # cn.ts, currency.ts, dhaka-date.ts, idempotency.ts
│   ├── store/
│   │   ├── index.ts
│   │   ├── hooks.ts
│   │   └── slices/                      # auth.slice.ts, cart-ui.slice.ts, ui.slice.ts
│   ├── config/                          # env.ts (Zod-validated public + server env)
│   ├── constants/                       # routes.ts, auth.ts, bd-districts.ts
│   ├── styles/                          # theme.css
│   └── types/                           # api.types.ts, auth.types.ts
└── tests/
    ├── unit/                            # Vitest tests mirroring features/ & lib/
    └── e2e/                             # Playwright specs with mocked API routes only
```

### Conventions & Guardrails
- **Naming:** `kebab-case.ts(x)` files, `PascalCase` components/types, `camelCase` hooks/functions, `SCREAMING_SNAKE_CASE` constants.
- **Import Rules:** Features export a public barrel `index.ts`; cross-feature imports go through `@/features/<name>`, never deep internal paths. Shared primitives live in `@/components/ui`, `@/components/shared`, `@/lib/*`.
- **File-Size Rule:** Keep every source file under ~300 lines; split complex forms/sections into focused subcomponents.
- **Code Hygiene:** Zero `as any`, zero `@ts-ignore`, zero `eslint-disable` in `src/`, zero mock/dummy data in `src/`.

---

## 8. State Management Strategy

### Server State — TanStack Query v5
- **SSR Prefetch + Hydration:** On SSR/ISR pages (`/` , `/products`, `/products/[slug]`, `/categories/[slug]`), Server Components fetch public data via `server-client.ts` (native `fetch` with Next.js `next: { revalidate, tags }`), optionally dehydrate into `<HydrationBoundary>` for interactive client subtrees (reviews, live cart/wishlist status).
- **Canonical Query Keys:**
  - `['site-config']` (`staleTime: 5m`)
  - `['banners', placement]` (`staleTime: 2m`)
  - `['categories', 'tree']`, `['categories', 'detail', slug]` (`staleTime: 5m`)
  - `['products', 'list', filters]`, `['products', 'featured']`, `['products', 'detail', slug]`, `['products', 'related', slug]` (`staleTime: 60s`)
  - `['sections', 'tree']`, `['sections', 'products', slug, page]` (`staleTime: 60s`)
  - `['flash-sales', 'active']` (`staleTime: 30s`)
  - `['reviews', slug, params]` (`staleTime: 60s`)
  - `['cart']` (`staleTime: 0`, refetched on window focus)
  - `['wishlist']` (`staleTime: 60s`, enabled only when authenticated)
  - `['checkout', 'session', id]` (`staleTime: 0`)
  - `['orders', 'list', params]`, `['orders', 'detail', id]` (`staleTime: 30s`, invalidated by Socket.IO `order:status` / `payment:status`)
  - `['account', 'profile']`, `['account', 'addresses']`, `['account', 'consents']`, `['notifications', 'list']`

### Client State — Redux Toolkit (Strictly Minimal, Justified)
1. **`auth.slice.ts`:** Holds synchronous `status` (`loading | authenticated | anonymous`) and `user` summary so headers, route guards, Socket.IO lifecycle, and cart-merge triggers react instantaneously without prop drilling.
2. **`cart-ui.slice.ts`:** Holds ephemeral cart drawer UI state (`isDrawerOpen`, `lastAddedVariantId`, `guestCartToken` header fallback when cross-site cookies are blocked). Server cart items remain in TanStack Query `['cart']` (never duplicated in Redux).
3. **`ui.slice.ts`:** Holds ephemeral storefront UI chrome (`isMobileMenuOpen`, `isSearchOpen`, `dismissedPopupBannerIds`). Theme preference is managed by `next-themes` (`attribute="class"`, `defaultTheme="system"`, `enableSystem`, zero-flash inline script).

---

## 9. Forms & Zod Validation Strategy

- Every form uses **React Hook Form** + **`@hookform/resolvers/zod`** with accessible `<label htmlFor>`, `aria-invalid`, `aria-describedby` inline error messages, and disabled submit state while pending.
- **Shared Schemas (`src/lib/validations/common.schema.ts`):**
  - `bdPhoneSchema`: `/^(?:\+8801|01)[3-9]\d{8}$/` (aligned with `auth.validation.ts:9`, `customers.validation.ts:13`, `checkout.validation.ts:3`).
  - `strongPasswordSchema`: min 8, max 128, upper + lower + number + special (aligned with `auth.validation.ts:12-19`).
- **Feature Schemas Aligned to Backend:**
  - `auth.schemas.ts` → `auth.validation.ts`
  - `checkout.schemas.ts` → `checkout.validation.ts` (`customerInfoSchema`, `shippingInfoSchema`, `deliveryMethodSchema`, `paymentMethodSchema`)
  - `account.schemas.ts` → `customers.validation.ts` (`updateCustomerProfileSchema`, `createAddressSchema`, `updateConsentsSchema`)
  - `reviews.schemas.ts` → `reviews.validation.ts` (rating 1–5, title/comment length)
  - `returns.schemas.ts` → `returns.validation.ts` (reasonCode, items, notes)
- **Backend Validation Error Mapping:** Reuse `mapBackendValidationErrors` pattern from `diano-admin/src/lib/crud/error-mapper.ts` to map `{ errors: [{ field, message }] }` directly onto RHF `setError(field, { message })` + form-level alert banner.

---

## 10. Component Inventory, Design Tokens & Dark Mode

### Design Tokens (`src/styles/theme.css` — Aligned with DIANO Brand)
- **Light Mode:**
  - Background: `#F2FAF6` (`--background`), Surface Card: `#FFFFFF` (`--card`), Mint Tint: `#DCEFE3` (`--mint`), Primary: `#15965F` (`--primary`), Primary Deep: `#146B45` (`--primary-deep`), Foreground Ink: `#172D26` (`--foreground`), Muted Ink: `#718078`, Border: `#E1EBE5`.
  - Soft Pastels for badges/promos/category tiles: Lavender `#F0E7FF`, Sky `#E2F3FC`, Peach `#FFF0E7`, Soft Green `#E7F8EC`.
- **Dark Mode (`.dark`):**
  - Background: `#0C1814`, Card: `#11221D`, Primary: `#1DBF7A`, Foreground: `#EAF4F0`, Border: `#1C3A31`.
  - Managed via `next-themes` (`defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange`) with a sun/moon toggle in the header — zero FOUC on SSR hydration.

### Component Inventory
- **Design-System (`components/ui` + `components/shared`):** `Button`, `Input`, `Select`, `Checkbox`, `Dialog`, `Sheet` (Cart Drawer & Mobile Nav), `Badge`, `Tabs`, `Accordion`, `Skeleton`, `Toast` (Sonner), `MoneyText`, `DateText`, `ProductCard`, `ProductCardSkeleton`, `RatingStars`, `SafeHtml`, `Breadcrumbs`, `Pagination`, `EmptyState`, `ErrorState`, `MotionFade` (Framer Motion wrapper honoring `useReducedMotion()`).
- **Feature Components:** `AnnouncementBar`, `StoreHeader`, `CategoryMegaMenu`, `SearchOverlay`, `HeroBannerCarousel`, `FlashSaleStrip`, `SectionProductCarousel`, `CategoryGrid`, `CatalogFilterSidebar`, `ProductGallery`, `VariantSelector`, `ProductSpecsTable`, `ReviewList`, `ReviewForm`, `CartDrawer`, `CartItemRow`, `CheckoutStepper`, `AddressPicker`, `ShippingMethodSelector`, `CouponBox`, `PaymentMethodSelector`, `PaymentResultVerifier`, `OrderTimeline`, `ReturnRequestModal`, `AccountSidebar`, `NotificationBell`.

---

## 11. Performance Plan

- **Images:** Exclusively `next/image` with `remotePatterns` allowlisting `res.cloudinary.com` (+ `localhost`/`127.0.0.1` in dev). Hero banner uses `priority` + `sizes="100vw"`; product cards use responsive `sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"` and lazy loading below the fold.
- **Code Splitting & Dynamic Imports:** `next/dynamic` for heavy/non-critical client modals (`SearchOverlay`, `CartDrawer`, `ReviewForm`, `ReturnRequestModal`, popup promo banner) and `socket.io-client` (loaded only when user is authenticated).
- **Streaming & Skeletons:** React `<Suspense>` boundaries around below-the-fold Home sections, Product Detail related products, and Reviews so TTFB & LCP remain fast.
- **Bundle & Lighthouse Targets:**
  - First-load JS on `/` and `/products/[slug]`: `< 150 KB` gzipped.
  - Lighthouse Mobile targets: Performance `>= 90`, Accessibility `>= 95`, Best Practices `>= 95`, SEO `>= 95`.
- **Caching:** ISR `revalidate` on public pages + `ETag` leveraged on `/public/site-config` + TanStack Query `staleTime` tuning to avoid redundant network waterfalls.

---

## 12. Security Plan

- **Headers & CSP (`next.config.ts`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `poweredByHeader: false`, strict CSP (`default-src 'self'`, `img-src 'self' data: blob: https://res.cloudinary.com`, `connect-src` limited to API/Socket origins, `object-src 'none'`, `frame-ancestors 'none'`).
- **XSS & Link Safety:** All CMS `richText` blocks and product HTML descriptions sanitized via `isomorphic-dompurify` (`SafeHtml`) before rendering; all banner `linkUrl` and CTA `buttonUrl` validated via `isSafeUrl()` (blocking `javascript:`, `data:`, `vbscript:`).
- **Auth & CSRF:** In-memory access token; `HttpOnly` refresh cookie relayed via allowlisted `/api/auth/[...action]` BFF with `Sec-Fetch-Site` and `Origin === Host` enforcement; sanitized `returnTo` blocking open redirects.
- **Payment Trust Rule:** Client **NEVER** trusts `?status=success` on `/payment/result` or client-side totals. Prices/totals are always computed server-side (`/cart/validate`, `/checkout/sessions/:id`), order creation requires a unique `Idempotency-Key` header, and `/payment/result` always verifies truth via `GET /api/v1/payments/:orderId/status`.
- **Cookies & CORS:** `withCredentials: true` on Axios; `diano-server` `CLIENT_URL` / `FRONTEND_URL` must match storefront origin in prod.

---

## 13. Testing Plan

- **Unit & Component Tests (Vitest + Testing Library + jsdom):**
  - Mirror every feature under `tests/unit/<feature>/` + `tests/unit/lib/` (MoneyText, DateText, BFF auth allowlist & CSRF, single-flight refresh, cart merge, checkout validation, payment result verification, SafeHtml XSS stripping, link safety).
  - Target: fast, deterministic, zero live network calls.
- **E2E Tests (Playwright under `tests/e2e/` — Mocked API Only):**
  - Critical flows: (1) Browse Home → Category → Product Detail → Select Variant → Add to Cart; (2) Cart quantity update → Checkout COD flow with `Idempotency-Key`; (3) Checkout SSLCOMMERZ initiation + `/payment/result` server-status verification; (4) Customer Login + Cart Merge + Protected `/account/orders` & `/account/wishlist`; (5) Dark mode toggle & keyboard/mobile responsiveness.
  - All E2E specs use `page.route()` mocked API responses — never depend on live DB state.

---

## 14. Deployment Plan

- **Recommended Hosting:** **Vercel** (optimal for Next.js 16 App Router ISR, Image Optimization, Edge/CDN caching, and preview deployments) — **Render** Web Service is a clean fallback if keeping all services on one provider.
- **Required Environment Variables (Names Only — Never Commit Values):**
  - Public: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_ENABLE_PHONE_AUTH`
  - Server-only: `BACKEND_API_URL`, `REVALIDATE_SECRET` (optional for on-demand ISR)
- **CORS & Cookie Domain Notes:**
  - In `diano-server` production env: set `CLIENT_URL` and `FRONTEND_URL` to the exact storefront origin (e.g. `https://diano.store`).
  - Because `diano-client` relays `diano_refresh_token` via same-origin BFF (`/api/auth/*`), auth cookies work reliably even across different domains (e.g., `diano.store` + `diano-server.onrender.com`) without third-party cookie blocking!
  - For guest cart (`diano_cart_token`) and guest checkout (`diano_checkout_secret`), `diano-client` reads and forwards the exposed `x-cart-token` and `x-checkout-secret` headers as a first-class fallback when browsers block cross-site cookies!

---

## 15. Backend Gaps Summary

Detailed in [`BACKEND_GAPS.md`](./BACKEND_GAPS.md). Top gaps affecting `diano-client`:
1. **`GAP-C1` (Blocker for Phone Auth):** No phone-only registration/login (`User.email` non-nullable, `loginSchema` email-only).
2. **`GAP-C2` (Blocker for Phone OTP):** No SMS provider for `/auth/otp/send` (email-only) and `/auth/otp/verify` does not issue auth tokens/session.
3. **`GAP-C3` (Major — Guest SSLCommerz):** `payments.controller.ts:95` reads `x-guest-token`, which is missing from `app.ts:76-84` CORS `allowedHeaders`.
4. **`GAP-C4` (Major — Checkout UX):** No public Bangladesh districts/areas lookup endpoint for shipping dropdowns (must ship static BD 64-district list in client until backend exposes zones/districts).
5. **`GAP-C5` (Minor — Live Notifications):** Socket.IO emits `order:status` and `payment:status` to `user:${userId}`, but does not emit `notification:new` to customer rooms.
6. **`GAP-C6` (Minor — Search UX):** No lightweight search autocomplete/suggestions endpoint.
7. **`GAP-C7` (Minor — Category Filter):** `GET /api/v1/products` filters by `categoryId`, not `categorySlug` (client resolves slug → id via `GET /categories/:slug`).
8. **`GAP-C8` (Minor — Public Coupons):** No public active promo/coupons listing endpoint (coupons must be typed manually at checkout).
9. **`GAP-C9` (Minor — Order Tracking Auth Policy):** `POST /api/v1/orders/track` is public while owner requested login-required order tracking (client will gate `/account/orders` behind auth; clarify if public `/track-order` is desired).
10. **`GAP-C10` (Minor — Guest Order Invoice/Detail):** `GET /orders/:id` requires auth; guest order confirmation relies on `POST /orders` response + `GET /payments/:orderId/status`.

---

## 16. Risks & Open Questions for Owner

### Key Risks
- **Phone Auth Expectation vs Backend:** Owner requested Email OR Phone register/login, but `diano-server` currently only supports Email+Password auth (`GAP-C1`/`GAP-C2`). Building the UI toggle + feature flag now lets us launch immediately with Email auth and flip Phone auth on once backend adds SMS/phone support.
- **Cross-Origin Guest Cookies on Safari/Brave:** Mitigated by persisting `x-cart-token` and `x-checkout-secret` response headers in `sessionStorage` and sending them on cart/checkout requests (plus fixing `GAP-C3` for guest payment status).
- **Empty Dev Catalog / Zero-Stock Products:** Storefront must render graceful Empty/Out-of-Stock states when dev DB has few active products.

### Open Questions for Owner
1. **Phone Auth Priority:** Should we proceed with Email+Password (+ optional phone field on register) in `diano-client` first, or add backend phone-login + SMS OTP (`GAP-C1`/`GAP-C2`) before Phase 5?
2. **Guest Checkout vs Login-Only Checkout:** Backend supports Guest Checkout (`POST /checkout/sessions`, `POST /orders`, `POST /payments/initiate` all allow guests). Should we keep Guest Checkout enabled while requiring login for Wishlist, Reviews, Account, and Order History?
3. **Public Order Tracking (`/track-order`):** Backend provides `POST /api/v1/orders/track` (orderNumber + phone). Should we expose a public `/track-order` page for guest buyers, or keep order tracking strictly inside `/account/orders` (login required)?
4. **Hosting Choice:** Confirm **Vercel** (recommended for Next.js 16 ISR/Image Optimization) vs **Render** so we tailor deployment docs and `CLIENT_URL`/`FRONTEND_URL` setup.

---

## 17. Phase Breakdown (Phases 1–8)

| Phase | Name | Deliverables & Verification Gate |
|---|---|---|
| **Phase 1** | **SCAFFOLD** | Next.js 16 + React 19 + TS strict + Tailwind 4 + `shadcn/ui` + Framer Motion + TanStack Query + Redux Toolkit + Axios + Vitest + Playwright + `openapi.json` typegen (`schema.d.ts`) + CSP/security headers (`next.config.ts`) + `MoneyText` / `DateText` / `SafeHtml` / `isSafeUrl`. Gate: `typecheck`, `lint`, `test`, `build` green. |
| **Phase 2** | **DESIGN SYSTEM + SHELL** | DIANO mint/pastel design tokens (`theme.css`), light/dark mode (`next-themes`, zero flash), `StoreHeader` (dynamic logo/favicon from `/public/site-config`), `AnnouncementBar`, `CategoryMegaMenu`, `MobileDrawer`, `Footer` (dynamic CMS links + social/contact), `ProductCard`, skeletons, Empty/Error states. Gate: unit tests + responsive light/dark check. |
| **Phase 3** | **HOME** | ISR Home page (`/`) with `HeroBannerCarousel`, `HomeSecondaryBanners`, `PopupBanner`, `FlashSaleStrip` (Dhaka countdown), `CategoryGrid`, `FeaturedProducts`, dynamic `SectionProductCarousel`s from `/public/sections`, plus `/pages/[slug]` CMS static pages & `/flash-sales`. Gate: unit tests + SSR/ISR build check. |
| **Phase 4** | **CATALOG** | `/products`, `/search`, `/categories`, `/categories/[slug]`, `/sections/[slug]`, `/products/[slug]` (gallery slots, variant/attribute selector, stock badge, specs table, related products, verified reviews list + auth-gated review submission). Gate: unit tests + SEO metadata/JSON-LD check. |
| **Phase 5** | **AUTH + ACCOUNT** | Same-origin BFF `/api/auth/[...action]`, single-flight 401 refresh + `navigator.locks` + `BroadcastChannel`, `/login`, `/register` (Email live + Phone tab ready/flagged), `/forgot-password`, `/reset-password`, `/verify-email`, auto cart-merge on login, protected `/account/*` (Overview, Profile, Addresses, Orders + Cancel COD + PDF Invoice, Returns, Wishlist, Notifications, Consents, GDPR export/delete) + Socket.IO `order:status`/`payment:status`. Gate: auth & account unit tests. |
| **Phase 6** | **CART + CHECKOUT** | `CartDrawer` + `/cart` (guest `x-cart-token` + auth, `/cart/validate` price/stock sync), `/checkout` multi-step flow (contact, BD district/area shipping + live fee calculation, delivery method, coupon apply/remove, COD + SSLCOMMERZ, `Idempotency-Key`), `/payment/result` (server-verified via `/payments/:orderId/status`), `/order-confirmation/[orderId]`. Gate: checkout/payment unit tests. |
| **Phase 7** | **POLISH + HARDENING** | Playwright E2E suite (5 critical flows with mocked API), Lighthouse performance/SEO/a11y audit (`>= 90/95`), bundle check, Framer Motion `prefers-reduced-motion` audit, `sitemap.ts`/`robots.ts`, full CSP/XSS/CSRF verification. Gate: all unit + E2E tests + production build green. |
| **Phase 8** | **DEPLOY + AI HOOKS** | Deployment guide (Vercel/Render env checklist, `CLIENT_URL`/`FRONTEND_URL` CORS sync, `/api/revalidate` hook), plus clean non-breaking `src/features/ai/` extension interfaces (AI stylist chat, visual search, smart recommendations hooks ready for future backend AI endpoints). |

---

## 18. Owner Decisions & Phase 1 Architectural Notes (Appended)

### Confirmed Owner Decisions
- **Phone Auth:** Launch with Email + Password first (optional BD phone on register); Phone auth tab remains feature-flagged OFF (`NEXT_PUBLIC_ENABLE_PHONE_AUTH=false`) until backend `GAP-C1` & `GAP-C2` are completed.
- **Guest Checkout:** Enabled (`POST /checkout/sessions`, `POST /orders`, `POST /payments/initiate`); Wishlist, Reviews, and Account (`/account/*`) strictly require customer login.
- **Order Tracking:** Include a public `/track-order` page (`POST /api/v1/orders/track`) for guest buyers in addition to full authenticated tracking inside `/account/orders`.
- **Hosting:** **Vercel** (Next.js 16 App Router ISR, Image Optimization, Edge CDN).
- **Same-Origin API Proxy Decision (`/api/proxy/[...path]`):**
  - Chosen **Next.js Route Handler** (`src/app/api/proxy/[...path]/route.ts`) over raw `next.config.ts` rewrites because:
    1. It enforces a **strict path allowlist** (customer/public prefixes only; `/admin/*` and `/internal/*` are blocked at the edge).
    2. It enforces **same-origin CSRF checks** (`Sec-Fetch-Site !== 'cross-site'` and `Origin === Host`) on all mutating methods (`POST`, `PUT`, `PATCH`, `DELETE`).
    3. It relays `diano_cart_token` (30d) and `diano_checkout_secret` (2h) onto the storefront origin as **first-party `HttpOnly; SameSite=Lax; Path=/` cookies**, preventing Safari/Brave third-party cookie blocking across Vercel + Render.
    4. It forwards `x-guest-token`, `x-cart-token`, `x-checkout-secret`, and `Idempotency-Key` server-to-server, completely eliminating **`GAP-C3`** CORS preflight errors!
- **Typography & Locale Decision:**
  - `<html lang="en">` (storefront UI copy is English with full Bangla product/CMS content support).
  - Fonts loaded via `next/font/google`: **Hind Siliguri** (`subsets: ['bengali', 'latin']`) for body text (crisp Bangla + Latin legibility, lightweight) + **Plus Jakarta Sans** (`subsets: ['latin']`) for modern editorial display headings.
- **Generated OpenAPI Types (`src/lib/api/generated/schema.d.ts`):** Committed to git (matching `diano-admin`'s `src/lib/api/schema.d.ts` convention so CI/Vercel builds work without requiring a sibling `diano-server` checkout).
- **UI Reference Policy (`docs/references/`):** If `docs/references/home-reference.png` is provided, it is strictly a **layout/spacing reference only** — never copy third-party logos, brand names, or copyrighted assets.


---

## 19. Phase 2 Cookie Scope & SSR Fetch Audit (Appended)

### Set-Cookie Scope Audit (`diano-server` vs `/api/proxy`)
- **`diano_refresh_token`** (`../diano-server/src/modules/auth/auth.controller.ts:20,45-54`): set by backend with `httpOnly: true`, `secure: isProd`, `sameSite: isProd ? 'none' : 'lax'`, `path: '/api/v1/auth'`, `maxAge: 7d`. Verified NOT relayed by `src/app/api/proxy/[...path]/route.ts`; auth token/refresh cookie exchange is strictly reserved for `/api/auth/[...action]` (Phase 5).
- **`diano_cart_token`** (`../diano-server/src/modules/cart/cart.controller.ts:11,24-29`, 30d) and **`diano_checkout_secret`** (`../diano-server/src/modules/checkout/checkout.controller.ts:13,35-40`, 2h): relayed by `src/app/api/proxy/[...path]/route.ts:173-193` with `httpOnly: true`, `secure: isProd`, `sameSite: 'lax'`, and **`path: '/api/proxy'`** (narrowed from `'/'` in Commit `968a6b3` so guest cookies are scoped strictly to `/api/proxy/*` and never leaked to non-API paths).
- **Proxy Hardening (`src/app/api/proxy/[...path]/route.ts`):** Added decoded path-segment traversal blocking (`..`, `%2e%2e`, backslashes) and nested `/admin` + `/internal` segment rejection, verified by 4 unit tests in `tests/unit/api/proxy-route.test.ts`.
- **SSR Direct Fetch (`src/lib/api/server-client.ts:20-24,69-85`):** Confirmed all RSC/ISR reads (`getCached<T>()`) call `${API_BASE_URL}/api/v1/*` directly (bypassing `/api/proxy`) with Next.js `next: { revalidate, tags }`.
- **Logo Fallback Safety (`src/components/layout/store-header.tsx`):** `StoreHeader` only renders `<Image>` for verified `https://res.cloudinary.com/...` URLs (matching `next.config.ts` `images.remotePatterns`) and falls back gracefully to the `DIANO` monogram wordmark if `site-config.logo` is a relative backend upload path (e.g., `/uploads/settings/...`) or fails to load.


---

## 20. Phase 3 Home Architecture & Revalidation Notes (Appended)

- **ISR & Per-Fetch Revalidation (`src/app/(shop)/page.tsx` + `src/features/home/api/home-api.ts`):**
  - Page `revalidate = 120`.
  - `/public/banners?placement=HOME_HERO|HOME_SECONDARY`: `revalidate: 300`, tag `banners`.
  - `/categories` & `/public/site-config`: deduplicated across `(shop)/layout.tsx` and `(shop)/page.tsx` via `React.cache()` (`revalidate: 300`, tags `categories`, `site-config`).
  - `/public/sections` & `/public/sections/{slug}/products?page=1&limit=10`: `revalidate: 120`, tags `sections`, `products`.
  - `/flash-sales`: `revalidate: 60`, tag `flash-sales` (plus client-side `endsAt` expiry verification so cached expired sales hide immediately).
  - `/products/featured?limit=10`: `revalidate: 120`, tag `products`.
- **On-Demand `/api/revalidate` Skipped (`GAP-C17`):** `diano-server` does not currently emit revalidation webhooks; `/api/revalidate` will be added in Phase 8 once backend webhook dispatch is defined.
- **Deterministic E2E Architecture:** `playwright.config.ts` runs `tests/e2e/mock-api/server.mjs` (port `4010`) alongside `next dev` (port `3005`, `API_BASE_URL=http://127.0.0.1:4010`, `DISABLE_SERVER_FETCH_CACHE=1`) so E2E never depends on live `diano-server` or Neon.


---

## 21. Phase 4 Catalog Architecture & SEO Policy (Appended)

- **Shared Mapper & Zero Float Math:** Moved product card mapping to `src/lib/mappers/product-card-mapper.ts` (shared by `features/home` and `features/catalog` with zero feature-to-feature imports) and replaced all price arithmetic with pure BigInt string helpers in `src/lib/format/decimal.ts` (`0` `parseFloat`/`Number(` calls on price fields in `src/`).
- **SEO & Indexing Rules (`src/features/catalog/api/catalog-seo.ts`):**
  - `/search`: `noindex, follow`.
  - `/categories/[...slug]` & `/sections/[slug]`: indexable on canonical page 1 without filters; `noindex, follow` on filtered views or `page > 1`.
  - `/products/[slug]`: `generateStaticParams` (top 20 fail-soft), `dynamicParams = true`, `revalidate = 120`, `Product` + `BreadcrumbList` JSON-LD serialized via `src/lib/seo/json-ld.ts`.


---

## Phase 5 Decisions & Auth / Private-Data Notes (Appended)
- **Auth BFF Cookie Policy:** `src/app/api/auth/[...action]/route.ts` re-scopes `diano_refresh_token` to `Path=/api/auth; HttpOnly; SameSite=Lax` (`Secure` in production), strips `refreshToken`/`refresh_token` recursively from all JSON responses, sets `Cache-Control: private, no-store`, and fast-paths unauthenticated `/api/auth/refresh` (no cookie) with `200 { accessToken: null, user: null }` to prevent guest console 401 noise.
- **No-Cache Private Data Guard:** `getCached()` in `src/lib/api/server-client.ts` rejects private prefixes (`/customers/me`, `/orders`, `/wishlist`, `/cart`, `/checkout`, `/notifications`, `/auth/`, `/payments`) at runtime, and `next.config.ts` sets `Cache-Control: private, no-store` on all `/account*`, auth, `/track-order`, and `/api/auth*` routes.
- **Single-Place Brand Theming:** `src/styles/theme.css` centralizes `--brand-primary`, `--brand-secondary`, and `--brand-accent` in one `BRAND — EDIT HERE` block with `color-mix(in srgb, ...)` derivation and `npm run check:contrast` WCAG AA verification (`docs/THEMING.md`).


---

## Phase 6 Architecture Decisions — Checkout, Idempotency, Payment Trust & Guest Confirmation (Appended)

- **Checkout State Machine:** Documented in `docs/UI_ANALYSIS_CHECKOUT.md` (`CART_READY -> SESSION_ACTIVE -> READY_TO_ORDER -> PLACING_ORDER -> ORDER_CREATED -> COD (/order/confirmation) | SSLCOMMERZ (allowlisted gateway -> /payment/result -> server status truth)`).
- **Idempotency-Key Design (`src/features/checkout/lib/checkout-helpers.ts`):** `IdempotencyKeyManager` generates a `crypto.randomUUID()` per `(sessionId, paymentMethod, grandTotal)` fingerprint, reuses the exact same key on network/timeout retries, and rotates it only on definitive completion, 409/422 errors, or session/total changes. Paired with a synchronous `submittingRef` double-submit lock that remains locked during navigation to `/order/confirmation`.
- **Payment Trust Rules:** `/payment/result` immediately strips URL query parameters via `window.history.replaceState({}, '', '/payment/result')` and ALWAYS calls `GET /api/proxy/payments/{orderId}/status`. URL `status=success` is never trusted; if the server returns `FAILED`, the UI renders `Payment Failed` with a Retry Payment button (`POST /payments/initiate` + `isAllowedGatewayUrl` HTTPS `*.sslcommerz.com` check).
- **Guest Order Confirmation (`GAP-C10`):** Non-PII snapshot (`orderId`, `orderNumber`, `paymentMethod`, `paymentStatus`, `orderStatus`, server `totals`, `items`, 30-minute TTL) stored in `sessionStorage` (`diano_order_confirmation`); zero phone/email/street address or tokens stored. Safe fallback directs users to `/track-order` after expiry or refresh in a new session.
- **Proxy Cookie Bridges (`GAP-C27`, `GAP-C28`):** `/api/proxy/[...path]/route.ts` injects `guestSecretToken` from the HttpOnly `diano_checkout_secret` cookie on `POST /orders` and forwards `x-guest-token` on `/payments/*` requests so guest secrets never touch client JavaScript.


---

## Phase 7 Section 7 — Security & Cookie Audit (Appended)

### Cookie Audit Table
| Cookie Name | Set By | Path | HttpOnly | SameSite | Secure | Purpose / Scope |
| --- | --- | --- | --- | --- | --- | --- |
| `refreshToken` (backend name) | `src/app/api/auth/[...action]/route.ts` | `/api/auth` | `true` | `Lax` | `true` in prod | Refresh rotation strictly scoped to `/api/auth/*`; never exposed to JS or `/api/proxy` |
| `diano_cart_token` | `src/app/api/proxy/[...path]/route.ts` | `/api/proxy` | `true` | `Lax` | `true` in prod | Guest cart identity; first-party cookie; spoofed client headers stripped |
| `diano_checkout_secret` | `src/app/api/proxy/[...path]/route.ts` | `/api/proxy` | `true` | `Lax` | `true` in prod | Guest checkout & payment status auth; bridged server-side only on `POST /orders` and `/payments/*` |

### Rate-Limiting & Serverless Note
- Next.js BFF routes (`/api/auth/*`, `/api/proxy/*`) run on serverless/edge instances where in-memory rate limiters do not share state across instances.
- All authoritative rate limiting (login lockout, `/orders/track`, checkout session creation, OTP/reset) is enforced upstream by `diano-server` (Redis/Express rate limiters). The BFF strictly enforces Origin/Sec-Fetch-Site checks, method allowlists, path allowlists, CRLF rejection, and a 1 MB request body limit (`413`).

### Transitive Dependency Audit (`npm audit --omit=dev`)
- 3 high-severity transitive advisories reported on `ws` (`GHSA-37g9-w4hg-h9qr`, server-side pong DoS) via `engine.io-client` -> `socket.io-client@4.8.4`.
- Browser `socket.io-client` uses native browser `WebSocket`, not Node `ws`. We intentionally do NOT run `npm audit fix --force` (which would downgrade `socket.io-client` to `4.2.0`). Monitor upstream `socket.io-client` / `engine.io-client` releases for a non-breaking patch.
