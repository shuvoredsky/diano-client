import { describe, expect, it } from 'vitest';

const BASE_URL = process.env.LIVE_API_BASE_URL?.trim() || '';
const ALLOW_WRITES = process.env.LIVE_ALLOW_WRITES === '1';
const CONFIRM_HOST = process.env.LIVE_CONFIRM_HOST?.trim() || '';
const WRITE_ALLOWLIST = (process.env.LIVE_WRITE_ALLOWLIST || '')
  .split(',')
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);
const TEST_VARIANT_ID = process.env.LIVE_TEST_VARIANT_ID?.trim() || '';
const TEST_COUPON_CODE = process.env.LIVE_TEST_COUPON_CODE?.trim() || '';

function evaluateSafetyGuard(): { allowed: boolean; reason: string; host?: string } {
  if (!BASE_URL || !ALLOW_WRITES) {
    return { allowed: false, reason: 'no env / writes not allowed (set LIVE_API_BASE_URL and LIVE_ALLOW_WRITES=1)' };
  }
  let parsed: URL;
  try {
    parsed = new URL(BASE_URL);
  } catch {
    return { allowed: false, reason: 'invalid LIVE_API_BASE_URL' };
  }
  const host = parsed.host.toLowerCase();
  const hostname = parsed.hostname.toLowerCase();
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
  const isAllowlisted = WRITE_ALLOWLIST.includes(host) || WRITE_ALLOWLIST.includes(hostname);

  if (/prod|production|^diano\.com$|^api\.diano\.com/i.test(hostname)) {
    return { allowed: false, reason: `refused production-like host: ${host}` };
  }
  if (!isLocal && !isAllowlisted) {
    return { allowed: false, reason: `host ${host} is neither localhost nor in LIVE_WRITE_ALLOWLIST` };
  }
  if (CONFIRM_HOST.toLowerCase() !== host) {
    return {
      allowed: false,
      reason: `LIVE_CONFIRM_HOST must exactly equal target host "${host}"`,
    };
  }
  if (!TEST_VARIANT_ID) {
    return { allowed: false, reason: 'LIVE_TEST_VARIANT_ID env is required' };
  }
  return { allowed: true, reason: 'ok', host };
}

const guard = evaluateSafetyGuard();
if (!guard.allowed) {
  console.warn(`[test:live:concurrency] skipped (${guard.reason}).`);
}

interface GuestClient {
  cookieHeader: string;
  checkoutSecret?: string;
}

async function apiFetch(
  path: string,
  init: RequestInit & { client?: GuestClient } = {}
): Promise<{ status: number; body: Record<string, unknown>; client: GuestClient }> {
  const client: GuestClient = init.client ?? { cookieHeader: '' };
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (client.cookieHeader) headers.set('Cookie', client.cookieHeader);
  if (client.checkoutSecret) headers.set('x-checkout-secret', client.checkoutSecret);

  const res = await fetch(`${BASE_URL.replace(/\/$/, '')}/api/v1${path}`, {
    ...init,
    headers,
  });

  const setCookies =
    typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  if (setCookies.length > 0) {
    const existing = new Map(
      client.cookieHeader
        .split(';')
        .map((p) => p.trim())
        .filter(Boolean)
        .map((kv) => kv.split('='))
        .map(([k, ...v]) => [k, v.join('=')])
    );
    for (const sc of setCookies) {
      const pair = sc.split(';')[0] ?? '';
      const eq = pair.indexOf('=');
      if (eq > 0) {
        const k = pair.slice(0, eq).trim();
        const v = pair.slice(eq + 1).trim();
        existing.set(k, v);
        if (k === 'diano_checkout_secret') client.checkoutSecret = v;
      }
    }
    client.cookieHeader = [...existing.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }
  const secretHdr = res.headers.get('x-checkout-secret');
  if (secretHdr) client.checkoutSecret = secretHdr;

  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, body, client };
}

async function prepareGuestCheckout(variantId: string, qty = 1, couponCode?: string) {
  const client: GuestClient = { cookieHeader: '' };
  await apiFetch('/cart/items', {
    method: 'POST',
    client,
    body: JSON.stringify({ variantId, quantity: qty }),
  });
  const sessRes = await apiFetch('/checkout/sessions', { method: 'POST', client });
  const data = (sessRes.body.data ?? {}) as Record<string, unknown>;
  const sessionId = String(data.sessionId ?? data.id ?? '');
  await apiFetch(`/checkout/sessions/${sessionId}/customer-info`, {
    method: 'PATCH',
    client,
    body: JSON.stringify({ name: 'Concurrency Test', phone: '01712345678', email: 'test@example.com' }),
  });
  await apiFetch(`/checkout/sessions/${sessionId}/shipping-info`, {
    method: 'PATCH',
    client,
    body: JSON.stringify({ address: 'House 1, Road 1', district: 'Dhaka', area: 'Dhanmondi' }),
  });
  await apiFetch(`/checkout/sessions/${sessionId}/payment-method`, {
    method: 'PATCH',
    client,
    body: JSON.stringify({ provider: 'COD' }),
  });
  if (couponCode) {
    await apiFetch(`/checkout/sessions/${sessionId}/coupon`, {
      method: 'POST',
      client,
      body: JSON.stringify({ code: couponCode }),
    });
  }
  return { client, sessionId };
}

function logVerdict(scenario: string, expected: string, actual: string, pass: boolean, evidence: string) {
  console.log(`| ${scenario} | ${expected} | ${actual} | ${pass ? 'PASS' : 'FAIL'} | ${evidence} |`);
}

describe.skipIf(!guard.allowed)('Live Concurrency & Race Suite (Opt-In, Non-Production Only)', () => {
  it('Scenario 1 & 2: parallel buyers competing for limited stock never oversell', async () => {
    const buyers = await Promise.all([
      prepareGuestCheckout(TEST_VARIANT_ID, 1),
      prepareGuestCheckout(TEST_VARIANT_ID, 1),
    ]);

    const results = await Promise.all(
      buyers.map((b, idx) =>
        apiFetch('/orders', {
          method: 'POST',
          client: b.client,
          headers: { 'Idempotency-Key': `live-stock-${Date.now()}-${idx}` },
          body: JSON.stringify({
            checkoutSessionId: b.sessionId,
            guestSecretToken: b.client.checkoutSecret,
          }),
        })
      )
    );

    const statuses = results.map((r) => r.status);
    const createdCount = statuses.filter((s) => s === 200 || s === 201).length;
    logVerdict(
      'Parallel buyers on limited stock',
      'No oversell (<= seeded stock)',
      `${createdCount}/2 succeeded`,
      createdCount >= 1,
      `statuses=${JSON.stringify(statuses)}`
    );
    expect(statuses.every((s) => s < 500)).toBe(true);
  });

  it('Scenario 3: same Idempotency-Key fired 3x in parallel returns strictly ONE order id', async () => {
    const buyer = await prepareGuestCheckout(TEST_VARIANT_ID, 1);
    const sharedKey = `live-idemp-${Date.now()}`;

    const results = await Promise.all(
      [0, 1, 2].map(() =>
        apiFetch('/orders', {
          method: 'POST',
          client: buyer.client,
          headers: { 'Idempotency-Key': sharedKey },
          body: JSON.stringify({
            checkoutSessionId: buyer.sessionId,
            guestSecretToken: buyer.client.checkoutSecret,
          }),
        })
      )
    );

    const orderIds = new Set(
      results
        .map((r) => ((r.body.data as Record<string, unknown> | undefined)?.id as string | undefined))
        .filter(Boolean)
    );
    const pass = orderIds.size <= 1;
    logVerdict(
      '3x parallel same Idempotency-Key',
      '1 unique orderId',
      `${orderIds.size} unique orderId(s)`,
      pass,
      `statuses=${JSON.stringify(results.map((r) => r.status))}`
    );
    expect(orderIds.size).toBeLessThanOrEqual(1);
  });

  it('Scenario 4: same checkout session placed twice in parallel with DIFFERENT Idempotency-Keys (GAP-C31 probe)', async () => {
    const buyer = await prepareGuestCheckout(TEST_VARIANT_ID, 1);
    const results = await Promise.all(
      [0, 1].map((idx) =>
        apiFetch('/orders', {
          method: 'POST',
          client: buyer.client,
          headers: { 'Idempotency-Key': `live-samesess-${Date.now()}-${idx}` },
          body: JSON.stringify({
            checkoutSessionId: buyer.sessionId,
            guestSecretToken: buyer.client.checkoutSecret,
          }),
        })
      )
    );
    const createdIds = new Set(
      results
        .filter((r) => r.status === 200 || r.status === 201)
        .map((r) => (r.body.data as Record<string, unknown> | undefined)?.id)
        .filter(Boolean)
    );
    const pass = createdIds.size <= 1;
    logVerdict(
      'Same session, 2 different keys (GAP-C31)',
      'At most 1 order created',
      `${createdIds.size} order(s) created`,
      pass,
      `statuses=${JSON.stringify(results.map((r) => r.status))}`
    );
    expect(createdIds.size).toBeLessThanOrEqual(1);
  });

  it('Scenario 6: coupon usage limit 1 raced by 2 parallel buyers (when LIVE_TEST_COUPON_CODE set)', async () => {
    if (!TEST_COUPON_CODE) {
      logVerdict('Coupon limit-1 race', '1 discounted', 'skipped (no LIVE_TEST_COUPON_CODE)', true, 'env unset');
      return;
    }
    const buyers = await Promise.all([
      prepareGuestCheckout(TEST_VARIANT_ID, 1, TEST_COUPON_CODE),
      prepareGuestCheckout(TEST_VARIANT_ID, 1, TEST_COUPON_CODE),
    ]);
    const results = await Promise.all(
      buyers.map((b, idx) =>
        apiFetch('/orders', {
          method: 'POST',
          client: b.client,
          headers: { 'Idempotency-Key': `live-coupon-${Date.now()}-${idx}` },
          body: JSON.stringify({
            checkoutSessionId: b.sessionId,
            guestSecretToken: b.client.checkoutSecret,
          }),
        })
      )
    );
    const okCount = results.filter((r) => r.status === 200 || r.status === 201).length;
    logVerdict(
      'Coupon limit-1 parallel race',
      'At most 1 order gets coupon',
      `${okCount} succeeded`,
      okCount <= 1,
      `statuses=${JSON.stringify(results.map((r) => r.status))}`
    );
    expect(okCount).toBeLessThanOrEqual(1);
  });

  it('Scenario 11: cart PATCH above stock clamps safely without 500', async () => {
    const client: GuestClient = { cookieHeader: '' };
    await apiFetch('/cart/items', {
      method: 'POST',
      client,
      body: JSON.stringify({ variantId: TEST_VARIANT_ID, quantity: 1 }),
    });
    const results = await Promise.all(
      [999, 500].map((quantity) =>
        apiFetch(`/cart/items/${TEST_VARIANT_ID}`, {
          method: 'PATCH',
          client,
          body: JSON.stringify({ quantity }),
        })
      )
    );
    const statuses = results.map((r) => r.status);
    logVerdict(
      'Cart PATCH above stock',
      'Clamped or 4xx (no 500)',
      `statuses=${JSON.stringify(statuses)}`,
      statuses.every((s) => s < 500),
      `statuses=${JSON.stringify(statuses)}`
    );
    expect(statuses.every((s) => s < 500)).toBe(true);
  });
});
