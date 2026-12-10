// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import * as serverClient from '@/lib/api/server-client';

describe('Section 3 — SEO sitemap.ts & robots.ts', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://diano.com.bd');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('robots() allows public routes, disallows all private/auth/transactional routes, and exposes sitemap URL', () => {
    const res = robots();
    expect(res.sitemap).toBe('https://diano.com.bd/sitemap.xml');
    const rule = Array.isArray(res.rules) ? res.rules[0] : res.rules;
    expect(rule?.allow).toBe('/');
    const disallowed = Array.isArray(rule?.disallow) ? rule.disallow : [];
    for (const priv of ['/account', '/cart', '/checkout', '/payment', '/order', '/api', '/login', '/_design']) {
      expect(disallowed).toContain(priv);
    }
  });

  it('sitemap() includes static, nested categories, sections, pages, products and excludes private paths', async () => {
    vi.spyOn(serverClient, 'getCached').mockImplementation(async (path: string) => {
      if (path === '/categories') {
        return {
          success: true,
          statusCode: 200,
          message: 'ok',
          data: [{ id: 'c1', name: 'Men', slug: 'men', children: [{ id: 'c2', name: 'Panjabi', slug: 'panjabi', children: [] }] }],
        };
      }
      if (path === '/public/sections') {
        return { success: true, statusCode: 200, message: 'ok', data: [{ slug: 'eid-collection', isActive: true }] };
      }
      if (path === '/public/pages') {
        return { success: true, statusCode: 200, message: 'ok', data: [{ slug: 'privacy-policy' }] };
      }
      if (path.startsWith('/products')) {
        return { success: true, statusCode: 200, message: 'ok', data: [{ slug: 'emerald-cotton-panjabi' }] };
      }
      return { success: true, statusCode: 200, message: 'ok', data: [] };
    });

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls).toContain('https://diano.com.bd/');
    expect(urls).toContain('https://diano.com.bd/contact');
    expect(urls).toContain('https://diano.com.bd/categories/men');
    expect(urls).toContain('https://diano.com.bd/categories/men/panjabi');
    expect(urls).toContain('https://diano.com.bd/sections/eid-collection');
    expect(urls).toContain('https://diano.com.bd/pages/privacy-policy');
    expect(urls).toContain('https://diano.com.bd/products/emerald-cotton-panjabi');

    for (const url of urls) {
      expect(url).not.toMatch(/\/(account|cart|checkout|payment|order|login|register|_design)/);
    }
  });

  it('sitemap() fails soft and returns static routes when backend API is down', async () => {
    vi.spyOn(serverClient, 'getCached').mockRejectedValue(new Error('Backend unreachable'));
    const entries = await sitemap();
    expect(entries.map((e) => e.url)).toEqual([
      'https://diano.com.bd/',
      'https://diano.com.bd/contact',
    ]);
  });
});
