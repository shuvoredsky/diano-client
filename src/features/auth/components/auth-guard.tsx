'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { sanitizeReturnTo } from '@/lib/auth/safe-return-to';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from './auth-provider';

export function AuthGuard({ children }: { children: ReactNode }) {
  const { status, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (status === 'anonymous') {
      const qs = searchParams?.toString();
      const rawCurrent = qs ? `${pathname}?${qs}` : pathname;
      const safeTarget = sanitizeReturnTo(rawCurrent, '/account');
      router.replace(`/login?returnTo=${encodeURIComponent(safeTarget)}`);
    }
  }, [status, pathname, searchParams, router]);

  if (status === 'loading' || !isAuthenticated) {
    return (
      <div
        data-testid="auth-guard-skeleton"
        aria-busy="true"
        className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6"
      >
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  }

  return <>{children}</>;
}
