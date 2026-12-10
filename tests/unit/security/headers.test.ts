import { describe, expect, it } from 'vitest';
import nextConfig from '../../../next.config';

describe('Security headers & CSP configuration (next.config.ts)', () => {
  it('sets hardened global security headers and strict CSP directives', async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    const rules = await nextConfig.headers?.();
    expect(rules).toBeDefined();

    const globalRule = rules?.find((r) => r.source === '/(.*)');
    expect(globalRule).toBeDefined();

    const headerMap = new Map(globalRule?.headers.map((h) => [h.key, h.value]) ?? []);
    const csp = headerMap.get('Content-Security-Policy') ?? '';

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("form-action 'self' https://sandbox.sslcommerz.com https://securepay.sslcommerz.com");

    expect(headerMap.get('X-Content-Type-Options')).toBe('nosniff');
    expect(headerMap.get('X-Frame-Options')).toBe('DENY');
    expect(headerMap.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(headerMap.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
    expect(headerMap.get('Cross-Origin-Resource-Policy')).toBe('same-origin');
  });

  it('enforces Cache-Control: private, no-store on all auth, account, cart, checkout, and API routes', async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const requiredPrivateSources = [
      '/account/:path*',
      '/account',
      '/login',
      '/register',
      '/cart',
      '/checkout',
      '/payment/:path*',
      '/order/:path*',
      '/api/auth/:path*',
      '/api/proxy/:path*',
    ];

    for (const source of requiredPrivateSources) {
      const rule = rules.find((r) => r.source === source);
      expect(rule, `Expected no-store rule for ${source}`).toBeDefined();
      const cacheControl = rule?.headers.find((h) => h.key === 'Cache-Control')?.value;
      expect(cacheControl).toBe('private, no-store');
    }
  });
});
