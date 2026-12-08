import { describe, expect, it } from 'vitest';
import { serializeJsonLd } from '@/lib/seo/json-ld';

describe('serializeJsonLd', () => {
  it('escapes </script><script>alert(1)</script>, &, U+2028, and U+2029 while staying valid JSON', () => {
    const payload = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'Evil </script><script>alert(1)</script> & Test\u2028Line\u2029End',
    };

    const serialized = serializeJsonLd(payload);
    expect(serialized).not.toContain('</script>');
    expect(serialized).not.toContain('<script>');
    expect(serialized).not.toContain('&');
    expect(serialized).not.toContain('\u2028');
    expect(serialized).not.toContain('\u2029');
    expect(serialized).toContain('\\u003c/script>');
    expect(serialized).toContain('\\u0026');
    expect(serialized).toContain('\\u2028');
    expect(serialized).toContain('\\u2029');

    // Must remain 100% parseable JSON returning the exact original string
    const reparsed = JSON.parse(serialized) as { name: string };
    expect(reparsed.name).toBe(payload.name);
  });
});
