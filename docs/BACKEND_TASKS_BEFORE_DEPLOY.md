# Backend Tasks Before Deploy — Prioritized `GAP-C1..C30` Tracker

All gaps below are traced to `../diano-server` evidence in `docs/BACKEND_GAPS.md`.

## Priority 1 — BLOCKERS (Must Resolve Before Public Launch)
| Gap ID | Summary | Storefront Impact | Suggested Backend Change | Effort |
| --- | --- | --- | --- | --- |
| **GAP-C13** | Local relative `/uploads/settings/...` paths instead of Cloudinary HTTPS URLs | Ephemeral disk on hosted deploys breaks store logo & uploaded assets | Route all settings/banner/category uploads through Cloudinary and return absolute `https://res.cloudinary.com/...` URLs | Small (2–4h) |
| **GAP-C18** | Flash sale items missing nested product info | Flash sale strip cannot show full product card metadata if items lack nested `product` | Include `product` (slug, title, images, price) in `listActiveFlashSales` repository query | Small (2–3h) |

## Priority 2 — SHOULD FIX (High Value for Launch Quality)
| Gap ID | Summary | Storefront Impact | Suggested Backend Change | Effort |
| --- | --- | --- | --- | --- |
| **GAP-C1** | Phone-only register/login not supported (`User.email` required) | Phone auth tab stays feature-flagged OFF | Make `User.email` nullable, accept `identifier` (email or BD phone) in auth schemas/service | Medium (1–2d) |
| **GAP-C2** | SMS OTP delivery & OTP-login missing | Cannot verify BD mobile numbers via SMS | Integrate BD SMS provider in `sendOtp` and add `POST /auth/otp/login` | Medium (1–2d) |
| **GAP-C3** | `x-guest-token` omitted from CORS `allowedHeaders` | Mitigated by Next.js same-origin `/api/proxy`, but direct clients fail CORS | Add `x-guest-token` to `allowedHeaders` in `diano-server/src/app.ts` | Tiny (15m) |
| **GAP-C27** | `POST /orders` reads `guestSecretToken` only from body (not cookie) | Mitigated by proxy injection from HttpOnly cookie | Also accept `req.cookies.diano_checkout_secret` in `orders.controller.ts` | Tiny (30m) |
| **GAP-C28** | `/payments/initiate` & `/payments/:orderId/status` ignore HttpOnly guest cookie | Mitigated by proxy forwarding `x-guest-token` | Accept `diano_checkout_secret` HttpOnly cookie in `payments.controller.ts` | Tiny (30m) |
| **GAP-C19** | `inStock` filter ignored in `GET /products` | Cannot offer "In Stock Only" filter | Filter against `InventoryLevel` available quantity in `products.repository.ts` | Small (2–4h) |
| **GAP-C21** | Public variant DTO omits numeric stock quantity | PDP cannot show exact remaining stock or low-stock badge | Include `availableStock` / `stockStatus` on `PublicVariantDto` | Small (2h) |
| **GAP-C22** | `price_asc`/`price_desc` sorted in JS memory after pagination | Multi-page price sorting is only page-local | Sort by denormalized `minVariantPrice` in SQL `orderBy` | Small (3–4h) |
| **GAP-C24** | Section products omit `defaultVariantId` | Section product cards route to PDP instead of 1-click wishlist/cart | Return `defaultVariantId` on `GET /public/sections/:slug/products` | Tiny (1h) |
| **GAP-C4 / C29** | No public shipping zones/districts endpoint | Checkout uses validated free-text district/area inputs | Add public cached `GET /api/v1/shipping/zones` returning districts & thresholds | Small (3–4h) |
| **GAP-C17** | No on-demand ISR revalidation webhook | Storefront updates wait up to `revalidate` TTL (60–300s) | Emit signed webhook to `diano-client` on admin catalog/CMS edits | Small (3–4h) |

## Priority 3 — NICE TO HAVE (Post-Launch Enhancements)
| Gap ID | Summary | Storefront Impact | Suggested Backend Change | Effort |
| --- | --- | --- | --- | --- |
| **GAP-C5 / C26** | `notification:new` not emitted to customer sockets; inbox deferred | Order/payment live updates work; general notification center deferred | Emit `notification:new` to `user:${userId}` | Small (2h) |
| **GAP-C6** | No lightweight search autocomplete endpoint | Header search submits to `/search?q=` | Add `GET /api/v1/products/suggestions?q=...` | Small (2–3h) |
| **GAP-C7** | `GET /products` accepts `categoryId` not `categorySlug` | Extra cached tree lookup on category SSR | Accept `categorySlug` in `productQuerySchema` | Tiny (1h) |
| **GAP-C8** | No public available coupons endpoint | Manual coupon code entry only | Add public active promotional coupons endpoint (opt-in flag) | Small (2h) |
| **GAP-C9** | Public track-order vs authenticated order detail | Handled cleanly via `/track-order` + `/account/orders/[id]` | No urgent change needed | — |
| **GAP-C10** | Guest order receipt/invoice endpoint | Guests see confirmation summary + `/track-order` | Optional signed guest receipt token endpoint | Small (3h) |
| **GAP-C11** | No newsletter subscription endpoint | Newsletter block omitted | Add `POST /api/v1/public/newsletter/subscribe` | Small (2h) |
| **GAP-C12** | No physical outlets/stores directory | Outlets block omitted | Add `GET /api/v1/public/outlets` | Small (3h) |
| **GAP-C14** | No brand logo strip endpoint | Brand strip omitted | Add `GET /api/v1/public/brands` | Small (2h) |
| **GAP-C15** | No store-wide testimonials endpoint | Testimonials block omitted | Add `GET /api/v1/public/testimonials` | Small (2h) |
| **GAP-C16** | No mobile app download URLs in site-config | App download banner omitted | Add `iosAppUrl` / `androidAppUrl` to `PublicSiteConfig` | Tiny (30m) |
| **GAP-C20** | `attributes` filter ignored in `GET /products` | Attribute facet filters omitted | Add JSONB variant attribute filtering + facets | Medium (1d) |
| **GAP-C23** | No resend email verification endpoint | `/verify-email` shows status + support guidance | Add rate-limited `POST /api/v1/auth/resend-verification` | Small (2h) |
| **GAP-C25** | No customer own reviews history endpoint | "My Reviews" tab omitted from `/account` | Add `GET /api/v1/customers/me/reviews` | Small (2h) |
| **GAP-C30** | No public contact form endpoint | `/contact` displays real `site-config` contact channels only | Add rate-limited `POST /api/v1/public/contact` | Small (2–3h) |


---

## Phase 8A — Concurrency Blockers & Risks (From Read-Only Audit `docs/CONCURRENCY_ANALYSIS.md`)

### New Priority 1 — BLOCKERS
| Gap ID | Summary | Storefront Impact | Suggested Backend Change | Effort |
| --- | --- | --- | --- | --- |
| **GAP-C31** | Checkout session double-order race (`orders.repository.ts:452-458, 621-631`) | Two parallel `POST /orders` with different `Idempotency-Key`s on the same `checkoutSessionId` can create duplicate orders | Use conditional `tx.checkoutSession.updateMany({ where: { id, status: { not: 'CONVERTED' } }, data: { status: 'CONVERTED' } })` asserting `count === 1` inside `$transaction` | Tiny (30m) |
| **GAP-C33** | Flash sale `soldCount` / `stockLimit` never enforced (`coupons.repository.ts:227-327`) | Flash sale items can oversell past `stockLimit` | Atomic conditional `UPDATE "FlashSaleItem" SET "soldCount" = "soldCount" + qty WHERE ... AND ("stockLimit" IS NULL OR "soldCount" + qty <= "stockLimit")` inside order tx | Small (2h) |
| **GAP-C35** | Parallel `POST /payments/initiate` duplicate payment rows (`payments.service.ts:76-92, 134-141`) | Two simultaneous initiate clicks can create two active `INITIATED` payment records for the same order | Add PostgreSQL partial unique index on `Payment(orderId)` for active statuses or lock `Order` row (`SELECT ... FOR UPDATE`) | Small (1–2h) |

### New Priority 2 — SHOULD FIX
| Gap ID | Summary | Storefront Impact | Suggested Backend Change | Effort |
| --- | --- | --- | --- | --- |
| **GAP-C32** | Two tabs creating two checkout sessions from same cart | Both sessions can convert to orders if stock >= 2 | Lock/clear source `Cart` inside order `$transaction` | Small (2h) |
| **GAP-C34** | Coupon `perUserLimit` checked only at apply time | Same user can exceed `perUserLimit` via parallel orders | Re-check `perUserLimit` atomically inside order `$transaction` | Small (1–2h) |
| **GAP-C36** | Parallel `POST /orders/:id/cancel` status check outside tx | Duplicate status history/notifications or cancel/payment race | Conditional `updateMany` on `Order.status` inside `$transaction` | Tiny (30m) |
