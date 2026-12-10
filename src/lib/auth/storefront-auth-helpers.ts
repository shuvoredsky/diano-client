import { clearAccessToken, getAccessToken, setAccessToken } from './token-store';
import { emitTokenRefreshed } from './auth-events';

const BOOTSTRAP_LOCK_NAME = 'diano-auth-bootstrap';
const INTENT_KEY = 'diano_guest_intent';
const INTENT_TTL_MS = 10 * 60 * 1000;

export interface StorefrontUser {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  role: string;
}

export type StorefrontAuthStatus = 'loading' | 'authenticated' | 'anonymous';

export function saveStorefrontGuestIntent(variantId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      INTENT_KEY,
      JSON.stringify({ type: 'wishlist:add', variantId, expiresAt: Date.now() + INTENT_TTL_MS })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function consumeStorefrontGuestIntent(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(INTENT_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(INTENT_KEY);
    const parsed = JSON.parse(raw) as { type?: string; variantId?: string; expiresAt?: number };
    if (
      parsed.type === 'wishlist:add' &&
      typeof parsed.variantId === 'string' &&
      typeof parsed.expiresAt === 'number' &&
      parsed.expiresAt > Date.now()
    ) {
      return parsed.variantId;
    }
    return null;
  } catch {
    return null;
  }
}

let inflightBootstrap: Promise<StorefrontUser | null> | null = null;
let cartMergedThisSession = false;

export async function mergeGuestCartOnce(): Promise<void> {
  if (cartMergedThisSession) return;
  const token = getAccessToken();
  if (!token) return;
  cartMergedThisSession = true;
  try {
    await fetch('/api/proxy/cart/merge', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({}),
    });
  } catch {
    // Non-fatal: do not lose user session or cart on merge failure
    cartMergedThisSession = false;
  }
}

export async function bootstrapStorefrontSession(): Promise<StorefrontUser | null> {
  if (inflightBootstrap) return inflightBootstrap;

  const run = async (): Promise<StorefrontUser | null> => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) {
        clearAccessToken();
        return null;
      }
      const json = (await res.json()) as {
        data?: { accessToken?: string | null; user?: StorefrontUser | null };
      };
      const token = json.data?.accessToken ?? null;
      if (!token) {
        clearAccessToken();
        return null;
      }
      setAccessToken(token);
      emitTokenRefreshed(token);
      if (json.data?.user) {
        return json.data.user;
      }
      const meRes = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!meRes.ok) return null;
      const meJson = (await meRes.json()) as { data?: StorefrontUser };
      return meJson.data ?? null;
    } catch {
      clearAccessToken();
      return null;
    }
  };

  inflightBootstrap = (async () => {
    try {
      if (typeof navigator !== 'undefined' && 'locks' in navigator && navigator.locks) {
        return await navigator.locks.request(BOOTSTRAP_LOCK_NAME, run);
      }
      return await run();
    } finally {
      inflightBootstrap = null;
    }
  })();

  return inflightBootstrap;
}
