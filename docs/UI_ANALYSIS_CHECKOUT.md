# DIANO Storefront — Cart, Checkout & Payment Backend Fact-Finding & UI Analysis

> **Evidence Policy:** Every endpoint, field, header, cookie, and error code below is traced directly to `../diano-server/src/modules/*` (`file:line`). Zero invented endpoints or fields.

---

## 1. Backend Contract Inventory

### 1.1 Cart (`../diano-server/src/modules/cart/`)
| Method & Path | Auth | Request | Response (`data`) | Evidence |
|---|---|---|---|---|
| `GET /api/v1/cart` | Optional (`diano_cart_token` cookie or `x-cart-token`) | — | `{ cart: { id, userId, isGuest, items: [{ id, variantId, productId, name, sku, quantity, price, lineTotal, compareAtPrice, inventoryType, thumbnailUrl }], totals: { subtotal, totalItems, distinctItems } } }` | `cart.routes.ts:26`, `cart.types.ts:45-71` |
| `DELETE /api/v1/cart` | Optional | — | Updated `CartResponseDto` (empty) | `cart.routes.ts:27`, `cart.controller.ts:101-113` |
| `POST /api/v1/cart/items` | Optional | `{ variantId: string, quantity: int > 0 }` | Updated `CartResponseDto` | `cart.routes.ts:28`, `cart.validation.ts:3-8` |
| `PATCH /api/v1/cart/items/:variantId` | Optional | `{ quantity: int >= 0 }` | Updated `CartResponseDto` | `cart.routes.ts:35`, `cart.validation.ts:10-14` |
| `DELETE /api/v1/cart/items/:variantId` | Optional | — | Updated `CartResponseDto` | `cart.routes.ts:36`, `cart.controller.ts:86-99` |
| `POST /api/v1/cart/validate` | Optional | — | `{ isValid: boolean, issues: [{ variantId, productId?, issue: 'PRICE_CHANGED'\|'OUT_OF_STOCK'\|'INSUFFICIENT_STOCK'\|'UNAVAILABLE', message, oldPrice?, newPrice?, availableQuantity?, requestedQuantity? }], updatedTotals }` | `cart.routes.ts:29`, `cart.types.ts:73-94` |
| `POST /api/v1/cart/merge` | Required (`Bearer`) | `{ guestToken?: string }` (or reads `diano_cart_token` cookie) | `{ mergedCartId, itemsCount, clampedItems: [{ variantId, requestedQuantity, mergedQuantity, reason }] }` | `cart.routes.ts:32`, `cart.controller.ts:115-120`, `cart.types.ts:96-107` |

- **Guest Cookie Flow (`cart.controller.ts:11-31`):** Sets `diano_cart_token` (`HttpOnly`, `maxAge: 30d`, `sameSite: 'none'` in prod / `'lax'` in dev) + `x-cart-token` response header. Our same-origin Next.js proxy (`/api/proxy/[...path]/route.ts`) relays `diano_cart_token` as a first-party `HttpOnly; Path=/api/proxy; SameSite=Lax` cookie (`Secure` in prod).
- **Rate limit:** 60 mutations/min (`429`).

### 1.2 Checkout Session (`../diano-server/src/modules/checkout/`)
| Method & Path | Auth | Request | Response (`data`) | Evidence |
|---|---|---|---|---|
| `POST /api/v1/checkout/sessions` | Optional (`diano_cart_token`) | — | `201` `CheckoutSessionSummaryDto` + sets `diano_checkout_secret` (`HttpOnly`, 2h TTL) | `checkout.routes.ts:39`, `checkout.controller.ts:31-71` |
| `GET /api/v1/checkout/sessions/:id` | Optional (`diano_checkout_secret` or `x-checkout-secret`) | — | `CheckoutSessionSummaryDto` | `checkout.routes.ts:40`, `checkout.controller.ts:73-90` |
| `PATCH /api/v1/checkout/sessions/:id/customer-info` | Optional | `{ name (2-100), phone (/^(?:\+8801\|8801\|01)[3-9]\d{8}$/), email?, consentForRecovery?: boolean }` | Updated `CheckoutSessionSummaryDto` | `checkout.routes.ts:43`, `checkout.validation.ts:5-15` |
| `PATCH /api/v1/checkout/sessions/:id/shipping-info` | Optional | `{ address (5-255), district (2-100), area (2-100) }` | Updated `CheckoutSessionSummaryDto` | `checkout.routes.ts:44`, `checkout.validation.ts:17-23` |
| `PATCH /api/v1/checkout/sessions/:id/delivery-method` | Optional | `{ code (min 2) }` | Updated `CheckoutSessionSummaryDto` | `checkout.routes.ts:45`, `checkout.validation.ts:25-29` |
| `PATCH /api/v1/checkout/sessions/:id/payment-method` | Optional | `{ provider: 'COD' \| 'SSLCOMMERZ' }` | Updated `CheckoutSessionSummaryDto` | `checkout.routes.ts:46`, `checkout.validation.ts:31-37` |
| `POST /api/v1/checkout/sessions/:id/coupon` | Optional | `{ code: string }` | Coupon result + updated totals | `checkout.routes.ts:49`, `coupons.controller.ts:103-119` |
| `DELETE /api/v1/checkout/sessions/:id/coupon` | Optional | — | Updated totals (discount `0.00`) | `checkout.routes.ts:50` |
| `POST /api/v1/checkout/sessions/:id/events` | Optional | `{ type: CheckoutEventType, metadata?: { step?, method?, deviceCategory? } }` | Event recorded | `checkout.routes.ts:53`, `checkout.validation.ts:39-67` |

- **Totals shape (`checkout.types.ts:107-113`):** `{ subtotal, shippingCharge, discount, tax, grandTotal }` — ALL Decimal strings computed strictly server-side.
- **Session Expiry:** 2 hours (`checkout.controller.ts:39`). When expired (`status === 'EXPIRED'` or `410`/`404`), client clears session ID, notifies user, preserves in-memory form values, and recreates a fresh session from cart.
- **Abandoned Checkout Consent (`checkout.validation.ts:13`):** Backend explicitly accepts `consentForRecovery: boolean` on `customer-info`. Client only sends `POST /checkout/sessions/:id/events` when `consentForRecovery === true` and ONLY on explicit step submit ("Continue"), never on keystroke/blur.

### 1.3 Shipping (`../diano-server/src/modules/shipping/`)
- `GET /api/v1/shipping/methods?district=&subtotal=&hasFreeShippingProducts=&totalWeightKg=` (`shipping.routes.ts:11`, `shipping.validation.ts:15-24`): returns calculated delivery methods (`code`, `name`, `charge`, `estimatedDays`, `isFree`).
- **Districts:** No public district list endpoint (`GAP-C4`/`GAP-C29`). `shippingInfoSchema` validates free-text `district` (2–100) and `area` (2–100).

### 1.4 Orders (`../diano-server/src/modules/orders/`)
- `POST /api/v1/orders` (`orders.routes.ts:114`, `orders.controller.ts:47-80`, `orders.validation.ts:25-29`):
  - **Required header:** `Idempotency-Key` (returns `400` if missing). Same key replay returns `200` with the same order (`isIdempotentReplay`).
  - **Body:** `{ checkoutSessionId, guestSecretToken?, customerNotes? (max 500) }`.
  - **Proxy bridge (`GAP-C27`):** `orders.controller.ts:66` reads `guestSecretToken` from `req.body` (not cookie). Our Next.js proxy injects `guestSecretToken` from the HttpOnly `diano_checkout_secret` cookie on `POST /api/proxy/orders` when absent so JS never touches the secret.

### 1.5 Payments (`../diano-server/src/modules/payments/`)
- `POST /api/v1/payments/initiate` (`payments.routes.ts:32-37`, `payments.service.ts:34-130`):
  - Body: `{ orderId, guestToken? }`; Header: `x-guest-token`.
  - Returns `{ paymentId, transactionId, gatewayUrl }`.
  - **Retry supported natively:** If all prior attempts are `FAILED`/`CANCELLED`/`EXPIRED`, backend re-reserves stock atomically and creates a new attempt (`payments.service.ts:95-123`).
  - **Host allowlist before redirect:** Validate `gatewayUrl` is `https:` on `*.sslcommerz.com` (plus `http://127.0.0.1:4010` / `http://localhost:4010` ONLY in non-production test mode).
- **SSLCOMMERZ Redirect:** Backend callbacks (`success`/`fail`/`cancel`) redirect browser to `${FRONTEND_URL}/payment/result?orderId=&status=&tranId=` (`payments.service.ts:336`).
- `GET /api/v1/payments/:orderId/status` (`payments.routes.ts:69-73`, `payments.service.ts:430-463`):
  - Guest auth via `x-guest-token` header (`GAP-C28`: proxy forwards `diano_checkout_secret` cookie as `x-guest-token`).
  - Returns `{ orderId, orderStatus, paymentStatus, payments }`.
  - **Trust Rule:** URL `status` query param is treated strictly as a hint and stripped via `history.replaceState`. UI ONLY renders truth from `GET /payments/:orderId/status`.

---

## 2. Guest Order Confirmation Decision (`GAP-C10`)

- Guests cannot call `GET /api/v1/orders/:id` (requires `authenticate`, `orders.routes.ts:127`).
- **Decision:**
  1. Immediately after `POST /orders` succeeds (for COD) or after `/payment/result` verifies `PAID`/`COMPLETED` via `GET /payments/:orderId/status`, store a **non-PII** confirmation snapshot (`orderId`, `orderNumber`, `paymentMethod`, `paymentStatus`, `orderStatus`, `items` summary, server `totals`, `expiresAt` 30m TTL — **NO phone, NO email, NO street address**) in `sessionStorage` under `diano_order_confirmation`.
  2. `/order/confirmation` renders this snapshot (with link to `/account/orders/[id]` for logged-in users or `/track-order` for guests with order number prefilled via in-memory/session hint, never URL PII).
  3. If the guest refreshes after TTL or opens `/order/confirmation` directly with no snapshot, render a safe fallback prompting them to use `/track-order`.

---

## 3. Checkout Reference Screenshot Analysis (`docs/references/gofullpage-shoppingzonebd-bd-checkout-2026-12-09-06_15_13.png`)

Layout reference ONLY (zero third-party names, logos, orange palette, or assets copied; DIANO mint brand tokens only):

| Reference Block | Visual Structure | DIANO Mapping (Real Data) | Status |
|---|---|---|---|
| **Page Title** | Centered bold title above 2-column grid | Minimal Checkout Header (DIANO logo + "Secure Checkout" badge, NO mega-menu/bottom nav) + clear title | Supported |
| **Left Column (2/3 width)** | 3 stacked rounded cards: (1) Cart Items review with thumb, title, variant, qty stepper, line total; (2) Delivery Zone radio cards with server charge; (3) Delivery Info form (Name, BD Phone, Address, Order Notes) | Stacked cards: (1) Items review from `session.items` (read-only/link to edit in `/cart`); (2) Customer Info + saved address picker (logged-in) + explicit recovery consent checkbox; (3) Shipping Address (`address`, `district`, `area`) + Delivery Method radio cards (`GET /shipping/methods`); (4) Payment Method (`COD` / `SSLCOMMERZ`) + Order Notes (`customerNotes`) | Supported |
| **Right Column (1/3 width, sticky)** | Order Summary card: Subtotal, Delivery Charge, Grand Total, inline Coupon input + Apply button, prominent full-width Confirm Order CTA, payment note | Sticky Order Summary card: server `session.totals` (`subtotal`, `shippingCharge`, `discount`, `tax`, `grandTotal`) via `MoneyText`, inline Coupon apply/remove (`POST/DELETE /checkout/sessions/:id/coupon`), Idempotent Place Order CTA, COD + SSLCOMMERZ trust note | Supported |
| **Hardcoded 2-zone Dhaka/Outside radio** | Static Inside Dhaka ৳80 / Outside ৳150 | Dynamic `GET /shipping/methods?district=&subtotal=` (never hardcode charges) | Supported (dynamic) |
| **District Dropdown** | Free text / zone | Free text `district` + `area` matching `shippingInfoSchema` (`GAP-C4`/`GAP-C29`) | GAP logged |

---

## 4. Checkout State Machine

```text
[CART_READY]
   │  POST /checkout/sessions
   ▼
[SESSION_ACTIVE] ◄──── 410/EXPIRED ────► [SESSION_EXPIRED] ──(preserve form in memory, recreate)──► [SESSION_ACTIVE]
   │  PATCH customer-info (+ optional consentForRecovery)
   │  PATCH shipping-info -> GET /shipping/methods
   │  PATCH delivery-method
   │  PATCH payment-method (COD | SSLCOMMERZ)
   │  POST/DELETE coupon
   ▼
[READY_TO_ORDER] ──(double-submit ref lock + Idempotency-Key)──► [PLACING_ORDER]
   │                                                                   │
   │  POST /orders (409/422 stock or field error) ◄────────────────────┘
   │  (same Idempotency-Key reused on network/timeout retry)
   ▼
[ORDER_CREATED]
   ├── COD ──────────► /order/confirmation (non-PII snapshot)
   └── SSLCOMMERZ ───► POST /payments/initiate ──► validate allowlisted HTTPS gatewayUrl ──► external redirect
                                                                                                  │
                                                                         SSLCOMMERZ callback ◄────┘
                                                                                  │
                                                                                  ▼
                                                                 /payment/result?orderId=&status=&tranId=
                                                                 (strip URL params -> GET /payments/:orderId/status)
                                                                   ├── PAID/COMPLETED ──► /order/confirmation (or success state)
                                                                   ├── PENDING/PROCESSING ──► bounded poll (5× backoff) -> confirming state
                                                                   └── FAILED/CANCELLED ──► Retry Payment (POST /payments/initiate) / Track Order
```

---

## 5. Error-Handling Table

| Scenario | HTTP / Code | Client Action |
|---|---|---|
| Empty cart on `/checkout` | `400` / 0 items | Redirect cleanly to `/cart` |
| Cart item out of stock / price changed | `POST /cart/validate` issues / `409` | Highlight per-line warnings, block checkout until resolved |
| Checkout session expired (2h) | `410` / `status === 'EXPIRED'` | Clear session ID, keep form values in memory, show banner + recreate session |
| Coupon invalid / expired / min spend | `400` / `404` / `422` | Show inline coupon error message; totals remain unchanged |
| `POST /orders` network timeout | Network error | Reuse SAME `Idempotency-Key` on retry |
| `POST /orders` field validation | `422` | Map `errors[]` to RHF fields; rotate `Idempotency-Key` on next distinct attempt |
| `POST /orders` stock changed | `409` | Show actionable banner with "Review Cart" CTA |
| Payment URL not on allowlisted host | Client guard | Block navigation, show safe error with retry CTA |
| URL says `status=success`, server says `FAILED` | `GET /payments/:orderId/status` | Render **FAILED** (never trust URL); offer Retry Payment |

