import { ApiClientError, type ApiErrorResponse, type ApiSuccessResponse } from '@/lib/api/api-error';
import { api } from '@/lib/api/browser-client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { getAccessToken } from '@/lib/auth/token-store';
import type { CustomerSessionUser } from '@/store/slices/auth-session.slice';
import type { AuthTokenResponse, PendingGuestIntent } from '../types/auth.types';

const INTENT_KEY = 'diano_pending_guest_intent';
const INTENT_TTL_MS = 10 * 60 * 1000;

async function bffRequest<T>(
  action: string,
  init: { method: 'GET' | 'POST' | 'PATCH'; body?: Record<string, unknown>; withAuth?: boolean }
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };

  if (init.withAuth) {
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`/api/auth/${action}`, {
    method: init.method,
    headers,
    credentials: 'include',
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
  });

  const json = (await res.json().catch(() => null)) as
    | ApiSuccessResponse<T>
    | ApiErrorResponse
    | null;

  if (!res.ok || !json || !json.success) {
    const err = json as ApiErrorResponse | null;
    throw new ApiClientError({
      message: err?.message || `Authentication request failed (${res.status})`,
      statusCode: res.status,
      errors: err?.errors,
      requestId: err?.requestId,
    });
  }

  return json.data;
}

export const authApi = {
  login: (payload: { email: string; password: string }) =>
    bffRequest<AuthTokenResponse>('login', { method: 'POST', body: payload }),

  register: (payload: { name: string; email: string; password: string; phone?: string }) =>
    bffRequest<AuthTokenResponse>('register', { method: 'POST', body: payload }),

  refresh: () => bffRequest<AuthTokenResponse>('refresh', { method: 'POST' }),

  logout: () => bffRequest<unknown>('logout', { method: 'POST', withAuth: true }),

  logoutAll: () => bffRequest<unknown>('logout-all', { method: 'POST', withAuth: true }),

  getMe: () =>
    bffRequest<CustomerSessionUser | { user: CustomerSessionUser }>('me', {
      method: 'GET',
      withAuth: true,
    }).then((data) => ('user' in data ? data.user : data)),

  forgotPassword: (email: string) =>
    api.post<{ message?: string }>(API_ENDPOINTS.AUTH.FORGOT_PASSWORD, { email }),

  resetPassword: (payload: { token: string; newPassword: string }) =>
    api.post<{ message?: string }>(API_ENDPOINTS.AUTH.RESET_PASSWORD, payload),

  verifyEmail: (token: string) =>
    api.post<{ message?: string }>(API_ENDPOINTS.AUTH.VERIFY_EMAIL, { token }),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    api.post<{ message?: string }>(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, payload),
};

/**
 * Stores a non-PII guest intent (e.g., wishlist variantId) in sessionStorage with a 10m TTL.
 */
export function savePendingGuestIntent(intent: Omit<PendingGuestIntent, 'expiresAt'>): void {
  try {
    const record: PendingGuestIntent = { ...intent, expiresAt: Date.now() + INTENT_TTL_MS };
    window.sessionStorage.setItem(INTENT_KEY, JSON.stringify(record));
  } catch {
    // ignore storage errors
  }
}

export function consumePendingGuestIntent(): PendingGuestIntent | null {
  try {
    const raw = window.sessionStorage.getItem(INTENT_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(INTENT_KEY);
    const parsed = JSON.parse(raw) as PendingGuestIntent;
    if (!parsed || typeof parsed.expiresAt !== 'number' || parsed.expiresAt < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
