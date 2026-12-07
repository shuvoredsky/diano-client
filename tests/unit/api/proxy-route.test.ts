// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST, PATCH, DELETE } from '@/app/api/proxy/[...path]/route';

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
  });

  it('blocks /admin, /internal, nested admin routes, and path traversal (raw & encoded)', async () => {
    const blocked = [
      ['admin', 'orders'],
      ['internal', 'jobs'],
      ['products', 'admin', 'all'],
      ['categories', 'admin', 'all'],
      ['products', '..', 'admin', 'orders'],
      ['products', '%2e%2e', 'admin'],
    ];

    for (const segments of blocked) {
      const res = await GET(makeRequest(segments.join('/')), {
        params: Promise.resolve({ path: segments }),
      });
      expect(res.status).toBe(404);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('allows GET without Origin check and blocks cross-site/cross-origin mutations', async () => {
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

  it('forwards Idempotency-Key + guest cart/checkout headers and strips hop-by-hop headers', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: { id: 'ord-1' } }), {
        status: 201,
        headers: {
          'content-type': 'application/json',
          'x-cart-token': 'cart-tok-1',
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
          'x-cart-token': 'cart-tok-1',
          'x-checkout-secret': 'chk-sec-1',
          'x-guest-token': 'guest-tok-1',
          connection: 'keep-alive',
          'keep-alive': 'timeout=5',
          'transfer-encoding': 'chunked',
        },
        body: JSON.stringify({ checkoutSessionId: 'sess-1' }),
      }),
      { params: Promise.resolve({ path: ['orders'] }) }
    );

    expect(res.status).toBe(201);
    expect(res.headers.get('x-cart-token')).toBe('cart-tok-1');
    const cookieHeader = res.headers.get('set-cookie') ?? '';
    expect(cookieHeader).toContain('diano_cart_token=cart-tok-1');
    expect(cookieHeader).toContain('Path=/api/proxy');
    expect(cookieHeader).toContain('HttpOnly');

    const forwardedHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Headers;
    expect(forwardedHeaders.get('idempotency-key')).toBe('idem-key-123');
    expect(forwardedHeaders.get('x-cart-token')).toBe('cart-tok-1');
    expect(forwardedHeaders.get('x-checkout-secret')).toBe('chk-sec-1');
    expect(forwardedHeaders.get('x-guest-token')).toBe('guest-tok-1');
    expect(forwardedHeaders.get('connection')).toBeNull();
    expect(forwardedHeaders.get('keep-alive')).toBeNull();
    expect(forwardedHeaders.get('transfer-encoding')).toBeNull();
  });

  it('passes through upstream 4xx/5xx error status and payload intact', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ success: false, statusCode: 422, message: 'Out of stock' }),
        { status: 422, headers: { 'content-type': 'application/json' } }
      )
    );

    const res = await POST(
      makeRequest('cart/items', {
        method: 'POST',
        headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
        body: JSON.stringify({ variantId: 'v-oos', quantity: 99 }),
      }),
      { params: Promise.resolve({ path: ['cart', 'items'] }) }
    );

    expect(res.status).toBe(422);
    const json = (await res.json()) as { message: string };
    expect(json.message).toBe('Out of stock');
  });
});
