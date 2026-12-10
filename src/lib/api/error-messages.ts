import { isApiClientError } from './api-error';

const REDACT_PATTERN =
  /(Bearer\s+[A-Za-z0-9._-]+|diano_(?:refresh_token|cart_token|checkout_secret)=[^;\s]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|(?:\+?8801|01)[3-9]\d{8})/gi;

export function redactSensitiveText(input: string): string {
  return input.replace(REDACT_PATTERN, '[REDACTED]');
}

/**
 * Maps backend HTTP status codes / errors to calm, actionable user-facing copy
 * without exposing stack traces or internal upstream details.
 */
export function mapUserErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!isApiClientError(err)) {
    return fallback;
  }

  switch (err.statusCode) {
    case 401:
      return 'Your session has expired. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested item could not be found.';
    case 409:
      return err.message || 'This request conflicted with the current state. Please refresh and try again.';
    case 429:
      return 'Too many requests. Please wait a moment and try again.';
    default:
      if (err.statusCode >= 500) {
        return 'Our servers are temporarily unavailable. Please try again shortly.';
      }
      return err.message || fallback;
  }
}

/**
 * Logs operational errors with tokens, cookies, emails, and BD phone numbers redacted.
 */
export function logSafeError(context: string, err: unknown): void {
  const rawMessage = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const safeMessage = redactSensitiveText(rawMessage);
  const status = isApiClientError(err) ? err.statusCode : undefined;
  if (process.env.NODE_ENV !== 'production') {
    console.warn(`[DIANO:${context}]`, { status, message: safeMessage });
  }
}
