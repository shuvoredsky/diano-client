import { describe, expect, it } from 'vitest';
import { sanitizeHtml } from '@/lib/validations/html-sanitizer';
import { getSafeHref, isSafeUrl } from '@/lib/validations/link-safety';

describe('html-sanitizer (XSS protection)', () => {
  it('strips script tags, inline handlers, iframes, and javascript: links while keeping safe markup', () => {
    const dirty =
      '<p>Hello <strong>DIANO</strong></p><script>alert("xss")</script><img src="x" onerror="alert(1)" /><a href="javascript:alert(2)">Click</a><iframe src="https://evil.com"></iframe>';
    const clean = sanitizeHtml(dirty);

    expect(clean).toContain('<p>Hello <strong>DIANO</strong></p>');
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('<iframe');
  });
});

describe('link-safety (URL validation)', () => {
  it('allows safe relative and http/https/mailto/tel URLs and rejects unsafe schemes', () => {
    expect(isSafeUrl('/products?category=men')).toBe(true);
    expect(isSafeUrl('https://diano.store/sale')).toBe(true);
    expect(isSafeUrl('#featured')).toBe(true);
    expect(isSafeUrl('mailto:support@diano.com.bd')).toBe(true);

    expect(isSafeUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeUrl('//evil.com/steal')).toBe(false);
    expect(isSafeUrl('/path\\evil')).toBe(false);
    expect(getSafeHref('javascript:alert(1)', '/')).toBe('/');
  });
});
