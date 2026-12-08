/**
 * Validates and resolves storefront media/logo URLs safely.
 * - Accepts absolute `https://` URLs (and `http://localhost` / `http://127.0.0.1` in non-prod).
 * - Blocks `javascript:`, `data:`, `vbscript:`, protocol-relative `//`, and control characters.
 * - Resolves relative `/uploads/...` paths against `apiOrigin` ONLY in non-production
 *   (because `diano-server/src/app.ts:124` only serves static `/uploads` when `NODE_ENV !== 'production'`).
 */
export function resolveMediaUrl(
  rawUrl: string | null | undefined,
  options: { apiOrigin?: string; isProduction?: boolean } = {}
): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Reject control characters, backslashes, or protocol-relative URLs
  if (/[\u0000-\u001F\u007F\\]/.test(trimmed) || trimmed.startsWith('//')) {
    return null;
  }

  const isProd = options.isProduction ?? process.env.NODE_ENV === 'production';

  // Relative backend upload path (dev-only static mount in diano-server)
  if (trimmed.startsWith('/uploads/')) {
    if (isProd || !options.apiOrigin) {
      return null;
    }
    try {
      const originUrl = new URL(options.apiOrigin);
      if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') {
        return null;
      }
      return `${originUrl.origin}${trimmed}`;
    } catch {
      return null;
    }
  }

  // Other relative paths are not resolvable media URLs
  if (trimmed.startsWith('/')) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol === 'https:') {
      return parsed.toString();
    }
    const allowLocalHttp = !isProd || process.env.E2E_LOCAL_MOCK_IMAGES === '1';
    if (
      allowLocalHttp &&
      protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
