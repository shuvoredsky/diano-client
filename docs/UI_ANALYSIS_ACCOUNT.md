# DIANO Storefront (`diano-client`) — Auth, Account, Wishlist, Reviews, Track Order & Reference Analysis

> **Evidence Scope:** Every endpoint, validation constraint, cookie rule, and Socket.IO event below is traced directly to `../diano-server/src/**` and `../diano-server/openapi.json`. Reference screenshots in `docs/references/` are analyzed strictly for **layout/spacing/interaction rhythm** — DIANO uses its own mint/forest brand tokens (`src/styles/theme.css`) and zero third-party logos, brand names, text, or assets.

---

## 1. Verified Backend Contracts

### 1.1 Authentication (`../diano-server/src/modules/auth/auth.{routes,validation,controller}.ts`)
- **`POST /api/v1/auth/register`:** `{ email (email), name (2..100), password (8..128, upper+lower+number+special), phone? (/^(?:\+8801|01)[3-9]\d{8}$/) }`. Returns user + access token (and sets `diano_refresh_token` HttpOnly cookie on backend).
- **`POST /api/v1/auth/login`:** `{ email, password }`. Rate-limited (`authRateLimiter`). Returns `{ user, accessToken }` + sets `diano_refresh_token` (`httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'lax', path: '/api/v1/auth', maxAge: 7d`).
- **`POST /api/v1/auth/refresh`:** Reads `diano_refresh_token` cookie (CSRF-checked via `verifyCookieOrigin`), rotates refresh token, returns fresh `{ accessToken, user? }`.
- **`POST /api/v1/auth/logout` & `POST /api/v1/auth/logout-all`:** Clears `diano_refresh_token` cookie and revokes session(s).
- **`GET /api/v1/auth/me` & `PATCH /api/v1/auth/me`:** Authenticated user identity + basic profile.
- **`POST /api/v1/auth/forgot-password`:** `{ email }` — enumeration-safe response.
- **`POST /api/v1/auth/reset-password`:** `{ token, newPassword (same PASSWORD_REGEX) }`.
- **`POST /api/v1/auth/verify-email`:** `{ token }` — no dedicated resend-verification endpoint (`GAP-C23`).
- **`POST /api/v1/auth/change-password`:** `{ currentPassword, newPassword }` (authenticated).
- **`GET /api/v1/auth/login-history`:** Authenticated recent login sessions.
- **BFF Strategy (`src/app/api/auth/[...action]/route.ts`):** Strictly allowlists `login`, `register`, `refresh`, `logout`, `logout-all`, `me`. Enforces `Origin`/`Sec-Fetch-Site` CSRF checks on mutations, strips `refreshToken` from JSON response body (never exposed to JS!), and relays `diano_refresh_token` as `HttpOnly; SameSite=Lax; Path=/api/auth; Secure (in prod)`.

### 1.2 Customer Account (`../diano-server/src/modules/customers/customers.validation.ts`)
- **`GET/PATCH /api/v1/customers/me/profile`:** `name (2..100)`, `phone (BD regex)`, `avatarUrl (url)`, `gender (MALE|FEMALE|OTHER)`, `dateOfBirth`.
- **`GET/POST/PATCH/DELETE /api/v1/customers/me/addresses`:** `type (SHIPPING|BILLING)`, `isDefault`, `fullName (2..100)`, `phone (BD regex)`, `alternativePhone? (BD regex)`, `addressLine (5..255)`, `district (2..50)`, `city (2..50)`, `area? (max 50)`, `postalCode? (max 20)`, `landmark? (max 100)`.
- **`GET/PATCH /api/v1/customers/me/consents`:** `consents: [{ channel: SMS|EMAIL|WHATSAPP, purpose: MARKETING|RECOVERY|ANALYTICS, isGranted }]`.
- **`POST /api/v1/customers/me/data-export`** & **`POST /api/v1/customers/me/delete-account`**.

### 1.3 Wishlist (`../diano-server/src/modules/wishlist/wishlist.{routes,service}.ts`)
- **All endpoints require authentication (`authenticate`).**
- **Identifier:** Strictly **`variantId`** (`POST /wishlist/items` `{ variantId }`, `DELETE /wishlist/items/:variantId`, `POST /wishlist/items/:variantId/move-to-cart`).
- **Response (`wishlist.service.ts:51-58`):** `{ wishlist: { id, userId, totalItems, items: [{ id, productId, variantId, productName, variantName, sku, price (Decimal string), compareAtPrice, thumbnailUrl, inventoryType, isAvailable, createdAt }] } }`.
- **Card Limitation (`GAP-C24`):** `GET /public/sections/:slug/products` (`sections.repository.ts:307-325`) returns `variantsCount` without `defaultVariantId`. Product cards from `/products` and `/products/featured` include `variants[0].id`, enabling direct card wishlist toggle; section cards without a `variantId` route to PDP for variant-level wishlisting.

### 1.4 Reviews (`../diano-server/src/modules/reviews/reviews.{validation,service}.ts`)
- **`POST /api/v1/products/{slug}/reviews`** (by **slug**, authenticated): `{ rating (int 1..5), title? (max 150), comment (3..2000), images? (max 5 URLs) }`.
- **Rules (`reviews.service.ts:101-143`):**
  1. One review per user per product (`409 Conflict`: `"You have already submitted a review for this product"`).
  2. Verified delivered purchase required (`403 Forbidden`: `"Verified purchase required: you can only review products from a delivered order"`).
  3. Created in **`PENDING`** status — UI displays honest moderation notice (`"Your review has been submitted and will appear after moderation"`).
- **Own Reviews List:** No `GET /customers/me/reviews` endpoint exists (`GAP-C25`).

### 1.5 Orders, Returns & Track Order (`../diano-server/src/modules/orders/orders.{validation,service}.ts`)
- **`GET /api/v1/orders`:** Authenticated paginated order list (`page`, `limit`, `status`, `paymentStatus`, `search`).
- **`GET /api/v1/orders/{id}`:** Order detail with items, Decimal totals, status, timeline, payment & shipping snapshot.
- **`POST /api/v1/orders/{id}/cancel`:** `{ reason? (max 500) }` — **allowed ONLY for customer's own `PENDING` COD orders** (`orders.service.ts:410-430`).
- **`GET /api/v1/orders/{id}/invoice`:** PDF invoice stream (downloaded safely via same-origin `/api/proxy/orders/{id}/invoice` with Bearer header -> Blob download).
- **`POST /api/v1/orders/track`:** Public, rate-limited (`orders.validation.ts:53-59`): `{ orderNumber (min 5), phone (/^(?:\+?8801|01)[3-9]\d{8}$/) }`. Generic 404 error (`"No order found matching the provided order number and phone"`) prevents enumeration (`orders.service.ts:487-495`).
- **Returns:** `GET /api/v1/reasons`, `POST /api/v1/orders/{id}/returns`, `GET /api/v1/orders/returns/my`.

### 1.6 Socket.IO Realtime (`../diano-server/src/sockets/socket.server.ts:52-218`)
- **Handshake Auth:** `auth: { token: accessToken }` (in-memory access token only; never connects for guests).
- **Events emitted to `user:${userId}`:**
  - `order:status`: `{ id, type: 'order:status', orderNumber, status, summary, timestamp }`
  - `payment:status`: `{ id, type: 'payment:status', paymentId, status, summary, timestamp }`
- **Connection URL:** Direct `NEXT_PUBLIC_SOCKET_URL` (already allowlisted in `next.config.ts` CSP `connect-src`).

---

## 2. Visual Reference Screenshots Analysis (`docs/references/`)

Verified files present in `docs/references/`:
1. `gofullpage-shoppingzonebd-bd-track-order-2026-12-09-06_11_48.png` (`529,890 bytes`)
2. `gofullpage-shoppingzonebd-bd-product-womens-premium-flannel-long-blazer-with-side-pockets-HG1650PAW-2026-12-09-06_12_44.png` (`4,537,115 bytes`)
3. `gofullpage-shoppingzonebd-bd-2026-12-07-12_07_41.png` (`11,245,297 bytes`)
4. `gofullpage-shoppingzonebd-bd-checkout-2026-12-09-06_15_13.png` (`667,924 bytes` — Phase 6 only, NOT built in Phase 5)

### 2.1 Track Order Reference (`track-order`)
- **Feasible Layout Cues Adopted (DIANO Mint/Forest Tokens):**
  - Breadcrumb → centered `"TRACK ORDER"` heading with brand underline accent.
  - Centered card (`max-w-lg`) with top brand bar, icon badge, `"Track Your Order"` heading, **3-step horizontal guide** (`1. Order ID` → `2. Phone number` → `3. See status`), icon-prefixed inputs (`orderNumber`, `phone`), full-width primary submit button, and privacy reassurance note.
  - Result panel renders status timeline, order items, payment/shipping badges, `MoneyText` / `DateText` (`Asia/Dhaka`), plus Account link for logged-in users.
- **Omitted:** Cloudflare Turnstile widget (`diano-server` uses backend rate limiting on `POST /orders/track`, no CAPTCHA token field).

### 2.2 Product Detail Reference (`product-detail`)
- **Feasible Layout Cues Adopted:**
  - Elevated 2-column product card: Gallery left; right column with bold title, **SKU pill with Copy button**, prominent `PriceText`, compact rounded variant chips, inline `QuantityStepper`, full-width disabled `"Add to cart — Available soon"` + Wishlist heart button, and **expandable/tabbed Description, Specifications & Reviews** ("Show more" toggle for long descriptions).
  - Centered `"Related Products"` heading with 4-column card grid below.
- **Omitted:** Third-party WhatsApp/Call-for-Order hardcoded numbers (contact info stays driven by `site-config` in footer).

### 2.3 Home Reference (`home`)
- **Feasible Improvements Adopted (appended in `docs/UI_ANALYSIS_HOME.md`):**
  - Cleaner section rhythm: bold uppercase/editorial section headers with subtle brand underline + bordered `"View All →"` pill link.
  - Crisp 5-column desktop product card density inside `ProductCarousel`, subtle card borders & full-width bottom `"View details"` button bar matching reference card hierarchy (without faking Add to Cart).
  - Compact circular category strip with centered labels and circular arrow buttons.
- **Omitted (Gaps):** Brand strip (`GAP-C14`), Customer testimonials (`GAP-C15`), Outlets (`GAP-C12`), App download (`GAP-C16`), Newsletter (`GAP-C11`).

