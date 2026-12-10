'use client';

import type { ReactNode } from 'react';
import { Toaster } from 'sonner';
import { StoreProvider } from './store-provider';
import { QueryProvider } from './query-provider';
import { AuthProvider } from '@/features/auth/components/auth-provider';

/**
 * Full client provider stack (Redux + TanStack Query + AuthProvider + Toaster).
 * Scoped ONLY to interactive app areas (auth, account, cart, checkout) so public
 * SSR/ISR storefront routes do not pay their initial JS cost.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <StoreProvider>
      <QueryProvider>
        <AuthProvider>
          {children}
          <Toaster richColors position="top-right" />
        </AuthProvider>
      </QueryProvider>
    </StoreProvider>
  );
}

