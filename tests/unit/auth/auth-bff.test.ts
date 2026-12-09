// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/auth/[...action]/route';

describe('Auth BFF Route (/api/auth/[...action])', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('rejects non-allowlisted auth actions with 404 and private no-store', async () => {
    const req = new NextRequest('http://localhost:3000/api/auth/admin-login', {
      method: 'POST',
      headers: { origin: 'http://localhost:3000' },
    });
    const res = await POST(req, { params: Promise.resolve({ action: ['admin-login'] }) });
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });

  it('rejects disallowed HTTP methods with 405', async () => {
    const req = new NextRequest('http://localhost:3000/api/auth/login', {
      method: 'GET',
    });
    const res = await GET(req, { params: Promise.resolve({ action: ['login'] }) });
    expect(res.status).toBe(405);
  });

  it('blocks cross-site POST via Sec-Fetch-Site or mismatched Origin with 403', async () => {
    const req1 = new NextRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'sec-fetch-site': 'cross-site' },
    });
    const res1 = await POST(req1, { params: Promise.resolve({ action: ['login'] }) });
    expect(res1.status).toBe(403);

    const req2 = new NextRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { origin: 'https://evil.example' },
    });
    const res2 = await POST(req2, { params: Promise.resolve({ action: ['login'] }) });
    expect(res2.status).toBe(403);
  });

  it('strips refreshToken from JSON body and sets HttpOnly Path=/api/auth cookie on login', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            accessToken: 'acc-123',
            refreshToken: 'ref-secret-xyz',
            user: { id: 'u-1', email: 'customer@diano.com', role: 'CUSTOMER' },
          },
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Set-Cookie': 'diano_refresh_token=ref-secret-xyz; HttpOnly; Path=/api/v1/auth; SameSite=Lax',
          },
        }
      )
    );

    const req = new NextRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
      },
      body: JSON.stringify({ email: 'customer@diano.com', password: 'Password@123' }),
    });

    const res = await POST(req, { params: Promise.resolve({ action: ['login'] }) });
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');

    const json = (await res.json()) as { data: Record<string, unknown> };
    expect(json.data.accessToken).toBe('acc-123');
    expect(json.data.refreshToken).toBeUndefined();
    expect(JSON.stringify(json)).not.toContain('ref-secret-xyz');

    const setCookie = res.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('diano_refresh_token=ref-secret-xyz');
    expect(setCookie.toLowerCase()).toContain('httponly');
    expect(setCookie.toLowerCase()).toContain('path=/api/auth');
    expect(setCookie.toLowerCase()).toContain('samesite=lax');
  });

  it('clears diano_refresh_token cookie on logout', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { message: 'Logged out' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const req = new NextRequest('http://localhost:3000/api/auth/logout', {
      method: 'POST',
      headers: { origin: 'http://localhost:3000' },
    });
    const res = await POST(req, { params: Promise.resolve({ action: ['logout'] }) });
    expect(res.status).toBe(200);
    const setCookie = res.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('diano_refresh_token=;');
    expect(setCookie.toLowerCase()).toContain('max-age=0');
  });
});
