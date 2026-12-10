// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCached } from '@/lib/api/server-client';

describe('server-client cache flag safety', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('ignores DISABLE_SERVER_FETCH_CACHE when NODE_ENV=production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('API_BASE_URL', 'https://api.diano.example');
    vi.stubEnv('DISABLE_SERVER_FETCH_CACHE', '1');

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    await getCached('/public/sections', { revalidate: 120, tags: ['sections'] });

    const fetchInit = fetchMock.mock.calls[0]?.[1] as RequestInit & {
      next?: { revalidate?: number; tags?: string[] };
    };
    expect(fetchInit.cache).toBeUndefined();
    expect(fetchInit.next).toEqual({ revalidate: 120, tags: ['sections'] });
  });

  it('rejects private/authenticated paths in getCached() so user data is never ISR-cached', async () => {
    const privatePaths = [
      '/customers/me/profile',
      '/orders',
      '/wishlist',
      '/cart',
      '/auth/me',
      '/notifications',
    ];
    for (const p of privatePaths) {
      await expect(getCached(p, { revalidate: 60 })).rejects.toThrow(/must never use getCached/i);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('configures Cache-Control: private, no-store on /account/*, /login, /register, and /api/auth/*', async () => {
    const { default: nextConfig } = await import('../../../next.config');
    const rules = (await nextConfig.headers?.()) ?? [];
    const noStoreSources = rules
      .filter((r) =>
        r.headers.some(
          (h) => h.key.toLowerCase() === 'cache-control' && h.value === 'private, no-store'
        )
      )
      .map((r) => r.source);

    expect(noStoreSources).toContain('/account/:path*');
    expect(noStoreSources).toContain('/login');
    expect(noStoreSources).toContain('/register');
    expect(noStoreSources).toContain('/cart');
    expect(noStoreSources).toContain('/checkout');
    expect(noStoreSources).toContain('/payment/:path*');
    expect(noStoreSources).toContain('/order/:path*');
    expect(noStoreSources).toContain('/api/auth/:path*');
  });
});
