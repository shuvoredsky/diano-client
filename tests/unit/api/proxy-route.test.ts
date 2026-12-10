// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST, PUT, PATCH, DELETE } from '@/app/api/proxy/[...path]/route';

function makeRequest(
  path: string,
  init: { method?: string; headers?: Record<string, string>; body?: string } = {}
): NextRequest {
  return new NextRequest(`http://localhost:3000/api/proxy/${path}`, {
    method: init.method ?? 'GET',
    headers: { host: 'localhost:3000', ...init.headers },
    body: init.body,
  });
}

describe('Same-Origin API Proxy (/api/proxy/[...path])', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('blocks /admin, /internal, nested admin routes, and raw/encoded traversal (%2e%2e, %2f)', async () => {
    const blocked = [
      ['admin', 'orders'],
      ['internal', 'jobs'],
      ['products', 'admin', 'all'],
      ['categories', 'admin', 'all'],
      ['products', '..', 'admin', 'orders'],
      ['products', '%2e%2e', 'admin'],
      ['products', '..%2fadmin'],
      ['products', '%2e%2e%2finternal'],
    ];

    for (const segments of blocked) {
      const res = await GET(makeRequest(segments.join('/')), {
        params: Promise.resolve({ path: segments }),
      });
      expect(res.status).toBe(404);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('allows GET without Origin check and blocks cross-site/cross-origin POST/PUT/PATCH/DELETE', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    const getRes = await GET(
      makeRequest('public/site-config', { headers: { 'sec-fetch-site': 'cross-site' } }),
      { params: Promise.resolve({ path: ['public', 'site-config'] }) }
    );
    expect(getRes.status).toBe(200);

    const crossSitePost = await POST(
      makeRequest('cart/items', {
        method: 'POST',
        headers: { 'sec-fetch-site': 'cross-site' },
        body: JSON.stringify({ variantId: 'v1', quantity: 1 }),
      }),
      { params: Promise.resolve({ path: ['cart', 'items'] }) }
    );
    expect(crossSitePost.status).toBe(403);

    const crossOriginPut = await PUT(
      makeRequest('customers/me/profile', {
        method: 'PUT',
        headers: { origin: 'https://evil.example' },
        body: JSON.stringify({ firstName: 'A' }),
      }),
      { params: Promise.resolve({ path: ['customers', 'me', 'profile'] }) }
    );
    expect(crossOriginPut.status).toBe(403);

    const crossOriginPatch = await PATCH(
      makeRequest('cart/items/v1', {
        method: 'PATCH',
        headers: { origin: 'https://evil.example' },
        body: JSON.stringify({ quantity: 2 }),
      }),
      { params: Promise.resolve({ path: ['cart', 'items', 'v1'] }) }
    );
    expect(crossOriginPatch.status).toBe(403);

    const crossOriginDelete = await DELETE(
      makeRequest('cart/items/v1', {
        method: 'DELETE',
        headers: { origin: 'https://evil.example' },
      }),
      { params: Promise.resolve({ path: ['cart', 'items', 'v1'] }) }
    );
    expect(crossOriginDelete.status).toBe(403);
  });

  it('allows same-origin PUT mutations', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: { updated: true } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    const res = await PUT(
      makeRequest('customers/me/profile', {
        method: 'PUT',
        headers: {
          origin: 'http://localhost:3000',
          'sec-fetch-site': 'same-origin',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ firstName: 'Diano' }),
      }),
      { params: Promise.resolve({ path: ['customers', 'me', 'profile'] }) }
    );
    expect(res.status).toBe(200);
  });

  it('forwards Idempotency-Key, strips spoofed client guest headers & hop-by-hop headers, and never reflects guest secret headers', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: { id: 'ord-1' } }), {
        status: 201,
        headers: {
          'content-type': 'application/json',
          'x-cart-token': 'cart-tok-1',
          'x-checkout-secret': 'chk-sec-1',
          'set-cookie': 'diano_cart_token=cart-tok-1; HttpOnly; Path=/',
        },
      })
    );

    const res = await POST(
      makeRequest('orders', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          'content-type': 'application/json',
          'idempotency-key': 'idem-key-123',
          'x-cart-token': 'spoofed-cart',
          'x-checkout-secret': 'spoofed-secret',
          'x-guest-token': 'spoofed-guest',
          connection: 'keep-alive',
          'keep-alive': 'timeout=5',
          'transfer-encoding': 'chunked',
        },
        body: JSON.stringify({ checkoutSessionId: 'sess-1', guestSecretToken: 'spoofed-body-secret' }),
      }),
      { params: Promise.resolve({ path: ['orders'] }) }
    );

    expect(res.status).toBe(201);
    expect(res.headers.get('x-cart-token')).toBeNull();
    expect(res.headers.get('x-checkout-secret')).toBeNull();

    const forwardedHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Headers;
    expect(forwardedHeaders.get('idempotency-key')).toBe('idem-key-123');
    expect(forwardedHeaders.get('x-cart-token')).toBeNull();
    expect(forwardedHeaders.get('x-checkout-secret')).toBeNull();
    expect(forwardedHeaders.get('x-guest-token')).toBeNull();
    expect(forwardedHeaders.get('connection')).toBeNull();
    expect(forwardedHeaders.get('keep-alive')).toBeNull();
    expect(forwardedHeaders.get('transfer-encoding')).toBeNull();

    // Without a cookie, client-sent guestSecretToken is stripped from POST /orders body
    const forwardedBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? '{}')) as Record<string, unknown>;
    expect(forwardedBody.guestSecretToken).toBeUndefined();
  });

  it('overwrites client-sent guestSecretToken and x-guest-token with HttpOnly cookie ONLY on POST /orders and /payments/*, and rejects oversized payloads', async () => {
    // 1. POST /orders overwrites spoofed guestSecretToken with HttpOnly cookie
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: { id: 'ord-2' } }), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      })
    );
    await POST(
      makeRequest('orders', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          'content-type': 'application/json',
          'idempotency-key': 'idem-2',
          cookie: 'diano_checkout_secret=real-cookie-secret',
        },
        body: JSON.stringify({ checkoutSessionId: 'chk-1', guestSecretToken: 'attacker-secret' }),
      }),
      { params: Promise.resolve({ path: ['orders'] }) }
    );
    const ordersBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? '{}')) as {
      guestSecretToken?: string;
    };
    expect(ordersBody.guestSecretToken).toBe('real-cookie-secret');

    // 2. GET /payments/:id/status overwrites spoofed x-guest-token with HttpOnly cookie
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: { paymentStatus: 'PAID' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    await GET(
      makeRequest('payments/ord-2/status', {
        method: 'GET',
        headers: {
          'x-guest-token': 'attacker-header',
          cookie: 'diano_checkout_secret=real-cookie-secret',
        },
      }),
      { params: Promise.resolve({ path: ['payments', 'ord-2', 'status'] }) }
    );
    const statusHeaders = fetchMock.mock.calls[1]?.[1]?.headers as Headers;
    expect(statusHeaders.get('x-guest-token')).toBe('real-cookie-secret');

    // 3. Non-payment/non-order paths NEVER receive bridged x-guest-token
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    await GET(
      makeRequest('products', {
        method: 'GET',
        headers: { cookie: 'diano_checkout_secret=real-cookie-secret' },
      }),
      { params: Promise.resolve({ path: ['products'] }) }
    );
    const prodHeaders = fetchMock.mock.calls[2]?.[1]?.headers as Headers;
    expect(prodHeaders.get('x-guest-token')).toBeNull();

    // 4. Oversized payload (>1MB) rejected with 413
    const hugeBody = 'x'.repeat(1_048_600);
    const res413 = await POST(
      makeRequest('orders', {
        method: 'POST',
        headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
        body: hugeBody,
      }),
      { params: Promise.resolve({ path: ['orders'] }) }
    );
    expect(res413.status).toBe(413);
  });

  it('enforces Set-Cookie scope (Path=/api/proxy, HttpOnly, Secure in prod) and never relays refresh cookie', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const headers = new Headers({ 'content-type': 'application/json' });
    headers.append('set-cookie', 'diano_cart_token=cart-prod-1; HttpOnly; Path=/');
    headers.append('set-cookie', 'diano_checkout_secret=chk-prod-1; HttpOnly; Path=/');
    headers.append('set-cookie', 'diano_refresh_token=secret-refresh; HttpOnly; Path=/api/v1/auth');

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: {} }), { status: 200, headers })
    );

    const res = await GET(makeRequest('cart'), {
      params: Promise.resolve({ path: ['cart'] }),
    });

    expect(res.status).toBe(200);
    const cookieHeader = res.headers.get('set-cookie') ?? '';
    expect(cookieHeader).toContain('diano_cart_token=cart-prod-1');
    expect(cookieHeader).toContain('diano_checkout_secret=chk-prod-1');
    expect(cookieHeader).toContain('Path=/api/proxy');
    expect(cookieHeader).toContain('HttpOnly');
    expect(cookieHeader).toContain('Secure');
    expect(cookieHeader).not.toContain('diano_refresh_token');
  });

  it('passes through upstream 4xx and 5xx error status and payload intact', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ success: false, statusCode: 422, message: 'Out of stock' }),
        { status: 422, headers: { 'content-type': 'application/json' } }
      )
    );

    const res422 = await POST(
      makeRequest('cart/items', {
        method: 'POST',
        headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
        body: JSON.stringify({ variantId: 'v-oos', quantity: 99 }),
      }),
      { params: Promise.resolve({ path: ['cart', 'items'] }) }
    );
    expect(res422.status).toBe(422);
    expect(((await res422.json()) as { message: string }).message).toBe('Out of stock');

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ success: false, statusCode: 503, message: 'Upstream maintenance' }),
        { status: 503, headers: { 'content-type': 'application/json' } }
      )
    );

    const res503 = await GET(makeRequest('products'), {
      params: Promise.resolve({ path: ['products'] }),
    });
    expect(res503.status).toBe(503);
    expect(((await res503.json()) as { message: string }).message).toBe('Upstream maintenance');
  });
});
