'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RefreshCw, Search } from 'lucide-react';
import { logSafeError } from '@/lib/api/error-messages';

export interface RouteErrorViewProps {
  scope: string;
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
  message?: string;
}

export function RouteErrorView({
  scope,
  error,
  reset,
  title = 'Something went wrong',
  message = 'We ran into a temporary issue loading this page. Your cart and account remain safe.',
}: RouteErrorViewProps) {
  useEffect(() => {
    logSafeError(scope, error);
  }, [scope, error]);

  return (
    <div
      role="alert"
      data-testid={`error-boundary-${scope}`}
      className="mx-auto flex max-w-lg flex-col items-center space-y-4 rounded-2xl border border-border bg-card p-8 text-center shadow-[var(--shadow-sm)]"
    >
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="font-display text-2xl font-extrabold text-foreground">{title}</h1>
      <p className="text-sm text-muted-foreground">{message}</p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={reset}
          data-testid="error-retry-btn"
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Try again</span>
        </button>
        <Link
          href="/"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-mint"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          <span>Home</span>
        </Link>
        <Link
          href="/search"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-mint"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>Search</span>
        </Link>
      </div>
    </div>
  );
}
