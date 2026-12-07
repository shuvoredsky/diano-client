import { describe, expect, it } from 'vitest';
import { resolveMediaUrl } from '@/lib/media/resolve-media-url';

describe('resolveMediaUrl', () => {
  it('accepts absolute https URLs', () => {
    expect(resolveMediaUrl('https://res.cloudinary.com/diano/image/upload/logo.png')).toBe(
      'https://res.cloudinary.com/diano/image/upload/logo.png'
    );
  });

  it('resolves relative /uploads/ paths against apiOrigin in non-production', () => {
    expect(
      resolveMediaUrl('/uploads/settings/logo.png', {
        apiOrigin: 'http://localhost:5000',
        isProduction: false,
      })
    ).toBe('http://localhost:5000/uploads/settings/logo.png');
  });

  it('returns null for relative /uploads/ paths in production (ephemeral disk / GAP-C13)', () => {
    expect(
      resolveMediaUrl('/uploads/settings/logo.png', {
        apiOrigin: 'https://api.diano.example',
        isProduction: true,
      })
    ).toBeNull();
  });

  it('rejects javascript:, data:, vbscript:, protocol-relative //evil.com, and control chars', () => {
    expect(resolveMediaUrl('javascript:alert(1)')).toBeNull();
    expect(resolveMediaUrl('data:image/svg+xml,<svg/>')).toBeNull();
    expect(resolveMediaUrl('vbscript:msgbox(1)')).toBeNull();
    expect(resolveMediaUrl('//evil.com/logo.png')).toBeNull();
    expect(resolveMediaUrl('https://res.cloudinary.com/a\nb.png')).toBeNull();
    expect(resolveMediaUrl('')).toBeNull();
    expect(resolveMediaUrl(null)).toBeNull();
  });
});
