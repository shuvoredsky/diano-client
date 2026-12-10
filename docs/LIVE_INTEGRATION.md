# DIANO Storefront — Live Local & Staging Integration Guide

## 1. Running `diano-server` + `diano-client` Locally Together

1. **Start `diano-server`** (default port `4000` or `5000`):
   - Ensure `FRONTEND_URL` points to `http://localhost:3000` (so SSLCOMMERZ redirects land on `http://localhost:3000/payment/result`).
   - Ensure `CORS_ORIGIN` includes `http://localhost:3000` (required for direct Socket.IO connections).
2. **Configure `diano-client/.env.local`** (variable NAMES only — never commit values):
   - `API_BASE_URL` — e.g. `http://localhost:4000`
   - `NEXT_PUBLIC_SITE_URL` — e.g. `http://localhost:3000`
   - `NEXT_PUBLIC_API_BASE_PATH` — `/api/proxy`
   - `NEXT_PUBLIC_SOCKET_URL` — e.g. `http://localhost:4000`
   - `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` — your Cloudinary cloud name
3. **Start `diano-client`:**
   ```bash
   npm run dev
   ```

## 2. Running the Opt-In Read-Only Live Backend Smoke (`npm run test:live`)

`tests/live/live-api.test.ts` is strictly **GET-only** (no orders, no registrations, no payments) and is excluded from default `npm test`.

```bash
# PowerShell
$env:LIVE_API_BASE_URL="http://localhost:4000"; npm run test:live

# Bash
LIVE_API_BASE_URL="http://localhost:4000" npm run test:live
```

When `LIVE_API_BASE_URL` is unset, `npm run test:live` explicitly reports **skipped (no LIVE_API_BASE_URL env set)** rather than silently passing.

## 3. Owner-Only Live Verification Checklist (Cannot Be Done Against Mock API)

- [ ] Guest COD checkout end-to-end against live Neon/Postgres DB
- [ ] Logged-in user COD checkout + guest cart merge + saved address prefill
- [ ] Real coupon apply/remove + stock-change `409` from `diano-admin`
- [ ] Customer COD order cancel + return request + PDF invoice download
- [ ] Public `/track-order` lookup against real order number + BD phone
- [ ] Live Socket.IO `order:status` / `payment:status` push when admin updates order status
- [ ] **SSLCOMMERZ Sandbox** payment (Success, Fail + Retry, Cancel, IPN webhook on a publicly reachable backend URL)
