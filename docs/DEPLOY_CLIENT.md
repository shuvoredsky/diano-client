# DIANO Client — Deployment & Production Readiness Guide

> **Important Launch Disclaimer:** Automated tests verify `diano-client` against deterministic mock APIs and strict static/security gates. **Never declare the storefront "production-ready" until a real end-to-end SSLCOMMERZ sandbox payment test (initiate → gateway → IPN → `/payment/result` → server-verified `PAID`) succeeds on a live deployed HTTPS URL.**

## 1. Recommended Hosting: Vercel (Singapore `sin1`)
- **Why Vercel:** Native Next.js 16 App Router ISR (`revalidate` + `tags`), zero-config Edge/Serverless BFF routes (`/api/auth/*`, `/api/proxy/*`), automatic HTTPS & HTTP/2, instant atomic rollbacks.
- **Region:** Set Serverless Function Region to **`sin1` (Singapore)** to minimize latency to Bangladesh users and Render/Neon Singapore instances.
- **Root Directory:** `diano-client` (if monorepo) or repository root (standalone `shuvoredsky/diano-client`).
- **Build Command:** `npm run build`
- **Node.js Version:** `20.x` or `22.x` (`engines.node >= 20.0.0`).

### Alternative Hosting: Render Web Service
- Runtime: Node 20+, Build: `npm ci && npm run build`, Start: `npm run start`.
- Note: Render free/starter instances sleep on idle (cold starts). Always prefer Vercel for Next.js ISR storefronts unless co-locating on paid Render instances.

## 2. Environment Variables (NAMES ONLY — Never Commit Values)

Set these in Vercel Project Settings (Production & Preview):

| Variable Name | Scope | Purpose |
| --- | --- | --- |
| `API_BASE_URL` | Server-only | Base URL of `diano-server` (e.g. `https://api.yourdomain.com/api/v1`) used by SSR/ISR fetches and BFF routes |
| `NEXT_PUBLIC_SITE_URL` | Public + Server | Canonical HTTPS origin of the storefront (e.g. `https://shop.yourdomain.com`) used for `metadataBase`, `sitemap.xml`, `robots.txt`, and Origin checks |
| `NEXT_PUBLIC_API_BASE_PATH` | Public | Same-origin BFF proxy path — set to `/api/proxy` |
| `NEXT_PUBLIC_SOCKET_URL` | Public | Origin of `diano-server` Socket.IO server (e.g. `https://api.yourdomain.com`) for authenticated live order updates |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Public | Cloudinary cloud name for product/banner image optimization |
| `NEXT_PUBLIC_ENABLE_PHONE_AUTH` | Public | Keep `false` until backend `GAP-C1` & `GAP-C2` are completed |

> **Never set `DISABLE_SERVER_FETCH_CACHE` or `E2E_LOCAL_MOCK_IMAGES` in production.** Both are test-only flags (`DISABLE_SERVER_FETCH_CACHE` is hard-ignored when `NODE_ENV=production`).

## 3. Required `diano-server` Configuration Updates
Before pointing `diano-client` to production `diano-server`:
1. **`FRONTEND_URL`:** Set to the deployed storefront origin (`https://shop.yourdomain.com`) so SSLCOMMERZ redirects land on `https://shop.yourdomain.com/payment/result?...`.
2. **`CORS_ORIGIN`:** Include the exact storefront origin (`https://shop.yourdomain.com`) for Socket.IO handshakes and direct media/API calls.
3. **Cloudinary Uploads (`GAP-C13`):** Ensure store logo, banners, category images, and product images are stored as absolute `https://res.cloudinary.com/...` URLs (not ephemeral local `/uploads/...` disk paths).
4. **CMS Pages:** Create and publish owner-authored pages in `diano-admin` for `about`, `privacy-policy`, `terms`, `return-policy`, and `shipping-policy`.
5. **Neon PostgreSQL Cold-Start:** First SSR request after DB idle may take 2–4s. `diano-client` uses a 7s server fetch timeout (`AbortSignal.timeout(7000)`) and fail-soft ISR fallbacks.

## 4. SSLCOMMERZ Sandbox → Live Transition
1. Verify sandbox checkout on the deployed HTTPS preview/staging URL:
   - Place an order with SSLCOMMERZ → confirm redirect to `https://sandbox.sslcommerz.com/...`
   - Complete payment → verify `diano-server` IPN callback updates order payment status to `PAID`
   - Verify browser lands on `/payment/result?orderId=...&status=...` and `diano-client` verifies status strictly via `GET /api/proxy/payments/:orderId/status` (never trusting URL params).
2. Switch `diano-server` SSLCOMMERZ credentials from Sandbox to Live (`https://securepay.sslcommerz.com` is already allowlisted in `next.config.ts` `form-action` CSP and `checkout-helpers.ts`).

## 5. 10-Minute Post-Deploy Smoke Checklist
1. Visit `/` — hero banner loads with `priority`, categories & sections stream in, 0 console errors.
2. Check `/robots.txt` and `/sitemap.xml` — valid URLs using production `NEXT_PUBLIC_SITE_URL`, private routes disallowed.
3. Verify security headers (`curl -I https://shop.yourdomain.com`): `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`, no `X-Powered-By`.
4. Verify `Cache-Control: private, no-store` on `/cart`, `/checkout`, `/login`, `/account`.
5. Browse Category → PDP → Add to Cart → `/cart` → Guest COD Checkout → `/order/confirmation` → `/track-order`.
6. Register/Login → Wishlist toggle → Account Orders → Logout (verify refresh cookie cleared).
7. Run live read-only contract check from local machine: `LIVE_API_BASE_URL=https://api.yourdomain.com npm run test:live`.
8. Execute one real SSLCOMMERZ sandbox payment and confirm `PAID` status in both storefront and `diano-admin`.

## 6. Rollback Procedure
- **Vercel:** Deployments → select previous green deployment → **Promote to Production** (instant atomic rollback, < 10s).
- **Git:** `git revert <commit>` on `main` (never `git push --force`).
