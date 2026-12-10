# DIANO Storefront — Manual Pre-Release Test Checklist (Cart, Checkout & Payment)

> **IMPORTANT DISCLAIMER:** All Phase 6 automated tests run against a deterministic local mock API (`tests/e2e/mock-api`). **Production readiness is NOT claimed until every item below — especially a real SSLCOMMERZ Sandbox payment flow on a deployed HTTPS URL with a live `diano-server` instance — has been manually executed and verified by the owner.**

---

## 1. Guest Cash on Delivery (COD) Flow
1. Open storefront in an incognito window (logged out).
2. Open a product detail page (`/products/<slug>`), select an in-stock variant, click **Add to cart**.
3. Verify Mini Cart Drawer opens, header cart badge increments, and server-calculated subtotal displays in BDT (`৳`).
4. Click **View cart** → verify `/cart` loads, increment quantity, verify server recalculates line total & subtotal.
5. Click **Proceed to Checkout** → verify `/checkout` opens with minimal header (no mega-menu or mobile bottom nav).
6. Enter Name, valid BD phone (`017XXXXXXXX`), Address, District (`Dhaka`), Area (`Banani`), click **Continue to Delivery Options**.
7. Select a delivery method → verify Delivery Charge and Grand Total update from server response.
8. Select **Cash on Delivery (COD)** and click **Confirm Order**.
9. Verify redirect to `/order/confirmation` showing Order ID, items, server totals, and link to `/track-order`.
10. Verify cart badge resets to 0.

## 2. Logged-In User COD Flow & Cart Merge
1. As a guest, add 1 item to cart.
2. Sign in at `/login` with a customer account that has a saved address.
3. Verify guest cart merges into user cart without losing items.
4. Go to `/checkout` → verify Name, Phone, Email, and default saved address are prefilled, and saved address chips appear.
5. Place a COD order → verify `/order/confirmation` shows **View Order in Account** linking to `/account/orders/<id>`.

## 3. Coupon Apply / Remove
1. On `/checkout`, enter an invalid or expired coupon code → verify clear inline error and unchanged Grand Total.
2. Enter a valid active coupon → verify discount line appears (`-৳...`) and Grand Total decreases per server response.
3. Click `×` to remove coupon → verify Grand Total restores to server value.

## 4. Stock Change & Cart Validation
1. Add an item to cart, then reduce its stock to `0` (or below cart qty) in `diano-admin`.
2. Reload `/cart` → verify red validation banner shows stock issue and **Proceed to Checkout** button is disabled.
3. Also test reducing stock while already on `/checkout` and clicking **Confirm Order** → verify `409` error banner with **Review Cart** CTA appears.

## 5. SSLCOMMERZ Sandbox Payment Flow (REQUIRED ON DEPLOYED HTTPS URL)
1. On `/checkout`, select **Online Payment (SSLCOMMERZ)** and click **Confirm & Pay Online**.
2. Verify browser redirects to `https://sandbox.sslcommerz.com/...` (never an unverified host).
3. **Success scenario:** Complete sandbox payment (Success) → verify redirect to `/payment/result`, URL query params are stripped immediately, server status check returns `PAID`, and **Payment Confirmed** renders.
4. **Fail scenario:** Start a new SSLCOMMERZ order and click **Fail** on sandbox → verify `/payment/result` renders **Payment Failed** with **Retry Payment** button; click **Retry Payment** and verify a new sandbox session opens.
5. **Cancel scenario:** Click **Cancel** on sandbox → verify `/payment/result` renders **Payment Cancelled** with **Retry Payment** button.
6. **Pending / IPN delay scenario:** Verify bounded polling runs and stops cleanly with *"We Are Still Confirming Your Payment"* if gateway confirmation is delayed.
7. **URL tampering check:** Manually open `/payment/result?orderId=<unpaid-order-id>&status=success` → verify UI does **NOT** show Paid and instead renders the real server status.

## 6. Refresh & Edge-Case Checks
1. **Refresh on `/payment/result`:** After query params are stripped, refreshing shows safe *"Payment Verification Unavailable"* fallback with **Track Order** link (no crash).
2. **Refresh on `/order/confirmation`:** Within the same tab session, non-PII summary remains; opening `/order/confirmation` in a new tab shows safe fallback linking to `/track-order`.
3. **Double-click Place Order:** Rapidly double-click **Confirm Order** → inspect Network tab and verify strictly **1** `POST /api/proxy/orders` request is sent with an `Idempotency-Key` header.
4. **Expired checkout session (2h TTL):** Wait for session expiry (or expire in DB) and click Confirm → verify friendly expiry notice appears, form values stay intact, and a fresh session is created.

## 7. Responsive & Dark Mode Checks
1. Test `/cart`, `/checkout`, `/payment/result`, and `/order/confirmation` at **360px**, **768px**, and **1280px** widths: verify zero horizontal scrolling and readable tap targets.
2. Toggle **Light / Dark** mode on every checkout & cart page: verify crisp contrast on inputs, radio cards, totals, error banners, and buttons.


---

## Phase 7 — Post-Deploy & Live Sandbox Verification Checklist (Owner Only)
- [ ] Verify `/robots.txt` and `/sitemap.xml` on live HTTPS domain (no private routes indexed).
- [ ] Verify HTTP security headers (`CSP`, `HSTS`, `X-Frame-Options: DENY`, `COOP`, `CORP`, `no-store` on `/cart`, `/checkout`, `/account`, `/login`).
- [ ] Verify CMS pages published in `diano-admin` (`about`, `privacy-policy`, `terms`, `return-policy`, `shipping-policy`) render cleanly at `/pages/[slug]` and `/contact` displays real `site-config` contact details.
- [ ] Run `LIVE_API_BASE_URL=https://<api-domain> npm run test:live` against the live backend and verify 0 schema drift errors.
- [ ] Complete one real SSLCOMMERZ sandbox payment on the deployed HTTPS URL (`initiate -> gateway -> IPN -> /payment/result -> PAID`) before switching SSLCOMMERZ to live credentials.


---

## Phase 8A — Concurrency & Multi-Device Manual Tests (Owner Checklist)
- [ ] **Two Devices Buy Last Unit:** Set a test variant's stock to `1` in `diano-admin`. Open `/checkout` on two phones/browsers simultaneously and tap **Place Order** at the same time. Confirm exactly ONE order succeeds, the other sees a clear stock error, and warehouse stock never goes negative.
- [ ] **Double-Tap Place Order:** On a slow 3G mobile connection, rapidly tap **Place Order** 3 times. Confirm only ONE `POST /api/proxy/orders` fires and only ONE order appears in `diano-admin`.
- [ ] **Two Browser Tabs Same Cart:** Open `/checkout` in two tabs of the same browser, complete COD checkout in Tab 1, then click **Place Order** in Tab 2. Confirm Tab 2 shows a clear conflict/session-converted error and creates NO duplicate order.
- [ ] **SSLCOMMERZ Sandbox Pay + Back Button + Reload:** Complete a sandbox payment → land on `/payment/result` → press browser Back and reload `/order/confirmation`. Confirm zero duplicate `POST /orders` or `POST /payments/initiate` calls and no hydration error.
