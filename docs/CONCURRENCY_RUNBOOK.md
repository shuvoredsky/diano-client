# DIANO Live Concurrency Test Runbook (`npm run test:live:concurrency`)

> **CRITICAL SAFETY WARNING:** This suite performs **real write mutations** (creates guest carts, checkout sessions, and COD orders). **NEVER run against your production Neon `main` database.** Always point `diano-server` at a local PostgreSQL instance or a dedicated Neon staging/test branch.

## 1. Prerequisites
1. Start `diano-server` connected to a **non-production test database** on `http://127.0.0.1:5000`.
2. In `diano-admin`, create or pick a dedicated test product variant:
   - Set its warehouse `onHand` stock to `1` (for last-unit race) or `2` (for N=5 race) and note its `variantId`.
   - Optionally create a test coupon with `usageLimit = 1` and note its code.

## 2. Required Environment Variables (NAMES ONLY)

The suite **refuses to run** (explicitly skips) unless **ALL** of these safety guards pass:

| Variable Name | Example / Rule | Purpose |
| --- | --- | --- |
| `LIVE_ALLOW_WRITES` | `1` | Explicit opt-in for write mutations |
| `LIVE_API_BASE_URL` | `http://127.0.0.1:5000` | Target backend URL (must be `localhost`/`127.0.0.1` or listed in `LIVE_WRITE_ALLOWLIST`; production-like hostnames are rejected) |
| `LIVE_CONFIRM_HOST` | `127.0.0.1:5000` | Must match `new URL(LIVE_API_BASE_URL).host` **exactly** |
| `LIVE_TEST_VARIANT_ID` | `<uuid>` | Dedicated test product variant ID |
| `LIVE_TEST_COUPON_CODE` | *(optional)* | Dedicated coupon with `usageLimit = 1` |
| `LIVE_WRITE_ALLOWLIST` | *(optional)* | Comma-separated staging hostnames if not running on localhost |

## 3. Running the Suite

```bash
# PowerShell example against local test server:
$env:LIVE_ALLOW_WRITES="1"
$env:LIVE_API_BASE_URL="http://127.0.0.1:5000"
$env:LIVE_CONFIRM_HOST="127.0.0.1:5000"
$env:LIVE_TEST_VARIANT_ID="<your-test-variant-id>"
npm run test:live:concurrency
```

## 4. Reading the Verdict Table
Each scenario outputs a Markdown table row:
`| Scenario | Expected | Actual | PASS/FAIL | Evidence |`

- Any **FAIL** indicates a real backend concurrency bug (see `docs/CONCURRENCY_ANALYSIS.md` for pre-identified risks `GAP-C31` through `GAP-C36`).
- After running, clean up test orders or reset your Neon test branch.
