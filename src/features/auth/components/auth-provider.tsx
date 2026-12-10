'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  emitSessionExpired,
  emitTokenRefreshed,
  subscribeAuthEvents,
} from '@/lib/auth/auth-events';
import { clearAccessToken, setAccessToken } from '@/lib/auth/token-store';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  clearAuthSession,
  setAuthLoading,
  setAuthSession,
  type AuthSessionStatus,
  type CustomerSessionUser,
} from '@/store/slices/auth-session.slice';
import { authApi } from '../api/auth-api';

const AUTH_CHANNEL_NAME = 'diano-auth-sync';
const BOOTSTRAP_LOCK_NAME = 'diano-auth-bootstrap-lock';

interface AuthContextValue {
  user: CustomerSessionUser | null;
  status: AuthSessionStatus;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: { email: string; password: string }) => Promise<CustomerSessionUser>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => Promise<CustomerSessionUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<CustomerSessionUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

let activeBootstrapPromise: Promise<CustomerSessionUser | null> | null = null;

async function runSingleFlightBootstrap(): Promise<CustomerSessionUser | null> {
  if (activeBootstrapPromise) return activeBootstrapPromise;

  const execute = async (): Promise<CustomerSessionUser | null> => {
    try {
      const refreshed = await authApi.refresh();
      if (!refreshed?.accessToken) {
        clearAccessToken();
        return null;
      }
      setAccessToken(refreshed.accessToken);
      emitTokenRefreshed(refreshed.accessToken);
      if (refreshed.user) {
        return refreshed.user;
      }
      return await authApi.getMe();
    } catch {
      clearAccessToken();
      return null;
    }
  };

  activeBootstrapPromise = (async () => {
    try {
      if (typeof navigator !== 'undefined' && 'locks' in navigator && navigator.locks) {
        return await navigator.locks.request(BOOTSTRAP_LOCK_NAME, execute);
      }
      return await execute();
    } finally {
      activeBootstrapPromise = null;
    }
  })();

  return activeBootstrapPromise;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { user, status } = useAppSelector((s) => s.authSession);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const clearLocalSession = useCallback(() => {
    clearAccessToken();
    dispatch(clearAuthSession());
    queryClient.removeQueries({ queryKey: ['account'] });
    queryClient.removeQueries({ queryKey: ['wishlist'] });
  }, [dispatch, queryClient]);

  const refreshSession = useCallback(async (): Promise<CustomerSessionUser | null> => {
    dispatch(setAuthLoading());
    const sessionUser = await runSingleFlightBootstrap();
    if (sessionUser) {
      dispatch(setAuthSession(sessionUser));
      return sessionUser;
    }
    clearLocalSession();
    return null;
  }, [dispatch, clearLocalSession]);

  useEffect(() => {
    let active = true;

    void (async () => {
      const sessionUser = await runSingleFlightBootstrap();
      if (!active) return;
      if (sessionUser) {
        dispatch(setAuthSession(sessionUser));
      } else {
        dispatch(clearAuthSession());
      }
    })();

    const unsubscribe = subscribeAuthEvents((event) => {
      if (event.type === 'SESSION_EXPIRED') {
        clearLocalSession();
      }
    });

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (msg) => {
        if (msg.data?.type === 'LOGOUT') {
          clearLocalSession();
        }
      };
    }

    return () => {
      active = false;
      unsubscribe();
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [dispatch, clearLocalSession]);

  const login = useCallback(
    async (payload: { email: string; password: string }): Promise<CustomerSessionUser> => {
      const res = await authApi.login(payload);
      setAccessToken(res.accessToken);
      emitTokenRefreshed(res.accessToken);
      const sessionUser = res.user ?? (await authApi.getMe());
      dispatch(setAuthSession(sessionUser));
      return sessionUser;
    },
    [dispatch]
  );

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      phone?: string;
    }): Promise<CustomerSessionUser> => {
      const res = await authApi.register(payload);
      setAccessToken(res.accessToken);
      emitTokenRefreshed(res.accessToken);
      const sessionUser = res.user ?? (await authApi.getMe());
      dispatch(setAuthSession(sessionUser));
      return sessionUser;
    },
    [dispatch]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // always clear local session even if server call fails
    } finally {
      clearLocalSession();
      emitSessionExpired();
      channelRef.current?.postMessage({ type: 'LOGOUT' });
    }
  }, [clearLocalSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated' && user !== null,
      isLoading: status === 'loading',
      login,
      register,
      logout,
      refreshSession,
    }),
    [user, status, login, register, logout, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth() must be used inside <AuthProvider>');
  }
  return ctx;
}

