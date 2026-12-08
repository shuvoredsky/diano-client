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
});
