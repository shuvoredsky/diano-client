/**
 * Sanitizes a `returnTo` query parameter to prevent open-redirect vulnerabilities.
 * Only single-slash relative paths on the same origin are allowed.
 */
export function sanitizeReturnTo(raw: string | null | undefined, fallback = '/account'): string {
  if (!raw) return fallback;

  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  // Must start with a single "/" and never "//" or "/\"
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }

  // Reject backslashes, control characters, tabs, or newlines
  if (/[\\\u0000-\u001F\u007F]/.test(trimmed)) {
    return fallback;
  }

  // Reject explicit scheme attempts embedded inside path
  if (/^\/?(?:https?|javascript|data|vbscript):/i.test(trimmed)) {
    return fallback;
  }

  // Avoid redirecting back to auth pages in a loop
  if (/^\/(?:login|register|forgot-password|reset-password)(?:[/?#]|$)/i.test(trimmed)) {
    return fallback;
  }

  return trimmed;
}
