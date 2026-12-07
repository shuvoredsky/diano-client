import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearAccessToken,
  getAccessToken,
  hasAccessToken,
  setAccessToken,
} from '@/lib/auth/token-store';
import { sanitizeReturnTo } from '@/lib/auth/safe-return-to';

describe('token-store (in-memory only)', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  it('stores, trims, and clears access tokens in memory', () => {
    expect(getAccessToken()).toBeNull();
    expect(hasAccessToken()).toBe(false);

    setAccessToken('  jwt-token-123  ');
    expect(getAccessToken()).toBe('jwt-token-123');
    expect(hasAccessToken()).toBe(true);

    clearAccessToken();
    expect(getAccessToken()).toBeNull();
  });
});

describe('sanitizeReturnTo (open-redirect guard)', () => {
  it('blocks external URLs, protocol-relative URLs, backslashes, scripts, and auth loops', () => {
    expect(sanitizeReturnTo('//evil.com')).toBe('/account');
    expect(sanitizeReturnTo('/\\evil.com')).toBe('/account');
    expect(sanitizeReturnTo('https://evil.com/phish')).toBe('/account');
    expect(sanitizeReturnTo('javascript:alert(1)')).toBe('/account');
    expect(sanitizeReturnTo('/account\n/orders')).toBe('/account');
    expect(sanitizeReturnTo('/login?next=/account')).toBe('/account');
  });

  it('allows safe internal storefront paths with query strings', () => {
    expect(sanitizeReturnTo('/account/orders')).toBe('/account/orders');
    expect(sanitizeReturnTo('/products/cotton-panjabi?size=L')).toBe(
      '/products/cotton-panjabi?size=L'
    );
  });
});
