# DIANO Storefront (`diano-client`) — Shell UI & Backend Mapping Analysis

> **Reference Check:** `docs/references/home-reference.png` is not present in `diano-client/docs/references/` at Phase 2 start (`Test-Path` returned `False`). This shell design follows DIANO's distinct mint/forest editorial brand identity (`#DCEFE3`, `#F2FAF6`, `#15965F`, `#146B45`, `#172D26`) and the Phase 2 storefront architecture specification.

## 1. Shell Regions & Real Backend Mapping

| Shell Region | UI Elements | Real Backend Endpoint (`openapi.json`) | Status |
|---|---|---|---|
| **Announcement Bar** | Top dismissible promo strip (links validated via `isSafeUrl`) | `GET /api/v1/public/banners?placement=ANNOUNCEMENT_BAR` | **SUPPORTED** |
| **Header — Brand** | Store logo (`next/image`) or `DIANO` wordmark fallback | `GET /api/v1/public/site-config` (`storeName`, `logo`, `favicon`) | **SUPPORTED** |
| **Header — Utility Links** | Track Order (`/track-order`), Sign In / Register (`/login`, `/register`), Wishlist (`/account/wishlist`), Cart (`/cart`), Theme Toggle (`light/dark/system`) | Static links + count badge slots (wired in Phase 5/6) | **SUPPORTED** |
| **Header — Search** | Debounced search input (`300ms`) submitting to `/search?q=...` | Full search at `GET /api/v1/products?q=...`; lightweight suggestions missing | **PARTIAL (`GAP-C6`)** |
| **Category Navigation** | Desktop recursive Mega-Menu (lazy panel on first open) + Mobile Sheet accordion drawer (`44px` tap targets) | `GET /api/v1/categories` (unlimited-depth active tree) | **SUPPORTED** |
| **Footer — Brand & Contact** | Store name, tagline, support phone/email/address, validated social links (`facebook`, `instagram`, etc.) | `GET /api/v1/public/site-config` (`contact`, `socialLinks`) | **SUPPORTED** |
| **Footer — Pages Columns** | Dynamic links to published CMS pages (`/pages/[slug]`) grouped by `POLICY` vs `ABOUT/FAQ/CUSTOM` | `GET /api/v1/public/pages` | **SUPPORTED** |
| **Footer — Payment Note** | Plain text badges: `Cash on Delivery (COD)` & `SSLCOMMERZ` (no fake third-party logos) | Verified `checkout.validation.ts:33` (`COD`, `SSLCOMMERZ`) | **SUPPORTED** |
| **Mobile Bottom Nav** | Fixed 5-item bar: Home (`/`), Categories (opens drawer), Search (`/search`), Cart (`/cart`), Account (`/account`); hidden on `md+` and checkout | Client navigation shell | **SUPPORTED** |

## 2. Features Intentionally NOT Hardcoded (Logged in `BACKEND_GAPS.md`)
- **Newsletter Signup Form:** No `POST /api/v1/newsletter/subscribe` endpoint exists in `openapi.json` → omitted from footer (`GAP-C11`).
- **Store Outlets / Branch Locator:** No public outlets/stores endpoint exists → omitted (`GAP-C12`).
- **Brand Directory / Testimonials / Mobile App Download Links:** No public endpoints exist → omitted (never hardcoded).
