const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

/**
 * Validates that a link URL (banner linkUrl, CMS CTA buttonUrl, etc.) is safe
 * and blocks javascript:, data:, vbscript:, protocol-relative //, and control chars.
 */
export function isSafeUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  // Reject ASCII control characters or backslashes
  if (/[\u0000-\u001F\u007F\\]/.test(trimmed)) {
    return false;
  }

  // Relative anchor or single-slash internal path (block protocol-relative //evil.com)
  if (trimmed.startsWith('#')) return true;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }

  try {
    const parsed = new URL(trimmed);
    return SAFE_PROTOCOLS.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

export function getSafeHref(rawUrl: string | null | undefined, fallback = '/'): string {
  return isSafeUrl(rawUrl) ? rawUrl!.trim() : fallback;
}
