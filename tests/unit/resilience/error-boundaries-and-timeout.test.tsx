import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RouteErrorView } from '@/components/shared/route-error-view';
import { ApiClientError } from '@/lib/api/api-error';
import { mapUserErrorMessage, redactSensitiveText } from '@/lib/api/error-messages';

describe('Section 4 — Error Boundaries, Safe Error Mapping & PII Redaction', () => {
  it('RouteErrorView renders alert and invokes reset() on Retry click', () => {
    const reset = vi.fn();
    render(<RouteErrorView scope="checkout" error={new Error('Network fail')} reset={reset} />);
    expect(screen.getByTestId('error-boundary-checkout')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('error-retry-btn'));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('mapUserErrorMessage maps HTTP status codes safely without leaking internals', () => {
    expect(mapUserErrorMessage(new ApiClientError({ message: 'raw stack', statusCode: 500 }))).toMatch(
      /temporarily unavailable/i
    );
    expect(mapUserErrorMessage(new ApiClientError({ message: 'rate', statusCode: 429 }))).toMatch(
      /too many requests/i
    );
    expect(mapUserErrorMessage(new ApiClientError({ message: 'unauth', statusCode: 401 }))).toMatch(
      /session has expired/i
    );
  });

  it('redactSensitiveText strips Bearer tokens, cookies, emails, and BD phone numbers', () => {
    const raw =
      'Failed Bearer eyJhbGciOi.abc.123 for ayesha@diano.com phone 01712345678 diano_refresh_token=xyz';
    const safe = redactSensitiveText(raw);
    expect(safe).not.toContain('eyJhbGciOi');
    expect(safe).not.toContain('ayesha@diano.com');
    expect(safe).not.toContain('01712345678');
    expect(safe).not.toContain('diano_refresh_token=xyz');
  });
});
