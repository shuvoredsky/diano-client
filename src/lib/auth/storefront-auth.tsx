'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { clearAccessToken, getAccessToken, setAccessToken } from './token-store';
import { emitSessionExpired, emitTokenRefreshed } from './auth-events';

const AUTH_CHANNEL_NAME = 'diano-auth-sync';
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

export interface StorefrontAuthContextValue {
  user: StorefrontUser | null;
  status: StorefrontAuthStatus;
  isAuthenticated: boolean;
  logout: () => Promise<void>;
  wishlistVariantIds: ReadonlySet<string>;
  wishlistCount: number;
  toggleWishlist: (variantId: string) => Promise<boolean>;
  cartCount: number;
  setCartCount: (count: number) => void;
  refreshCartCount: () => Promise<void>;
}

const DEFAULT_CTX: StorefrontAuthContextValue = {
  user: null,
  status: 'anonymous',
  isAuthenticated: false,
  logout: async () => {},
  wishlistVariantIds: new Set<string>(),
  wishlistCount: 0,
  toggleWishlist: async () => false,
  cartCount: 0,
  setCartCount: () => {},
  refreshCartCount: async () => {},
};

const StorefrontAuthContext = createContext<StorefrontAuthContextValue>(DEFAULT_CTX);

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

function consumeStorefrontGuestIntent(): string | null {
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

async function mergeGuestCartOnce(): Promise<void> {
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

async function bootstrapStorefrontSession(): Promise<StorefrontUser | null> {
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

export function StorefrontAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StorefrontUser | null>(null);
  const [status, setStatus] = useState<StorefrontAuthStatus>('loading');
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(() => new Set());
  const [cartCount, setCartCount] = useState<number>(0);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const loadWishlist = useCallback(async () => {
    const token = getAccessToken();
    if (!token) return;
    try {
      const res = await fetch('/api/proxy/wishlist', {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        data?: { wishlist?: { items?: Array<{ variantId: string }> } };
      };
      const items = json.data?.wishlist?.items ?? [];
      setWishlistIds(new Set(items.map((i) => i.variantId)));
    } catch {
      // Fail-soft
    }
  }, []);

  const refreshCartCount = useCallback(async () => {
    try {
      const token = getAccessToken();
      const res = await fetch('/api/proxy/cart', {
        method: 'GET',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        data?: {
          cart?: {
            totals?: { totalItems?: number };
            itemCount?: number;
            items?: Array<{ quantity?: number }>;
          };
          itemCount?: number;
        };
      };
      const count =
        json.data?.cart?.totals?.totalItems ??
        json.data?.cart?.itemCount ??
        json.data?.itemCount ??
        (json.data?.cart?.items ?? []).reduce((sum, i) => sum + (i.quantity ?? 0), 0);
      if (typeof count === 'number' && Number.isFinite(count)) {
        setCartCount(count);
      }
    } catch {
      // Fail-soft
    }
  }, []);

  useEffect(() => {
    let active = true;
    void bootstrapStorefrontSession().then(async (sessionUser) => {
      if (!active) return;
      if (sessionUser) {
        setUser(sessionUser);
        setStatus('authenticated');
        const pendingVariant = consumeStorefrontGuestIntent();
        if (pendingVariant) {
          const token = getAccessToken();
          if (token) {
            await fetch('/api/proxy/wishlist/items', {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({ variantId: pendingVariant }),
            }).catch(() => {});
          }
        }
        void loadWishlist();
        await mergeGuestCartOnce();
        void refreshCartCount();
      } else {
        setUser(null);
        setStatus('anonymous');
        void refreshCartCount();
      }
    });

    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(AUTH_CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event: MessageEvent<{ type?: string }>) => {
        if (event.data?.type === 'LOGOUT') {
          clearAccessToken();
          setUser(null);
          setStatus('anonymous');
          setWishlistIds(new Set());
        }
      };
    }

    return () => {
      active = false;
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [loadWishlist, refreshCartCount]);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // Clear local session regardless
    }
    clearAccessToken();
    emitSessionExpired();
    setUser(null);
    setStatus('anonymous');
    setWishlistIds(new Set());
    channelRef.current?.postMessage({ type: 'LOGOUT' });
  }, []);

  const toggleWishlist = useCallback(
    async (variantId: string): Promise<boolean> => {
      const token = getAccessToken();
      if (!token) return false;
      const wasSaved = wishlistIds.has(variantId);
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (wasSaved) next.delete(variantId);
        else next.add(variantId);
        return next;
      });
      try {
        const res = await fetch(
          wasSaved
            ? `/api/proxy/wishlist/items/${encodeURIComponent(variantId)}`
            : '/api/proxy/wishlist/items',
          {
            method: wasSaved ? 'DELETE' : 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: wasSaved ? undefined : JSON.stringify({ variantId }),
          }
        );
        if (!res.ok) throw new Error('Wishlist toggle failed');
        return !wasSaved;
      } catch {
        // Optimistic rollback on error
        setWishlistIds((prev) => {
          const next = new Set(prev);
          if (wasSaved) next.add(variantId);
          else next.delete(variantId);
          return next;
        });
        return wasSaved;
      }
    },
    [wishlistIds]
  );

  const value = useMemo<StorefrontAuthContextValue>(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated' && user !== null,
      logout,
      wishlistVariantIds: wishlistIds,
      wishlistCount: wishlistIds.size,
      toggleWishlist,
      cartCount,
      setCartCount,
      refreshCartCount,
    }),
    [user, status, logout, wishlistIds, toggleWishlist, cartCount, refreshCartCount]
  );

  return (
    <StorefrontAuthContext.Provider value={value}>{children}</StorefrontAuthContext.Provider>
  );
}

export function useStorefrontAuth(): StorefrontAuthContextValue {
  return useContext(StorefrontAuthContext);
}

