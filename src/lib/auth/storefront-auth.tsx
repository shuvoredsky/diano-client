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
import { clearAccessToken, getAccessToken } from './token-store';
import { emitSessionExpired } from './auth-events';
import {
  bootstrapStorefrontSession,
  consumeStorefrontGuestIntent,
  mergeGuestCartOnce,
  saveStorefrontGuestIntent,
  type StorefrontAuthStatus,
  type StorefrontUser,
} from './storefront-auth-helpers';

export { saveStorefrontGuestIntent, type StorefrontAuthStatus, type StorefrontUser };

const AUTH_CHANNEL_NAME = 'diano-auth-sync';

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
