'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, XCircle } from 'lucide-react';
import { isApiClientError } from '@/lib/api/api-error';
import { authApi } from '@/features/auth/api/auth-api';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const [token] = useState(() => searchParams.get('token')?.trim() ?? '');
  const [state, setState] = useState<'verifying' | 'success' | 'error'>(
    token ? 'verifying' : 'error'
  );
  const [message, setMessage] = useState<string>(
    token ? 'Verifying your email address...' : 'Verification token is missing or invalid.'
  );

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('token=')) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    if (!token) return;

    let active = true;
    void (async () => {
      try {
        await authApi.verifyEmail(token);
        if (!active) return;
        setState('success');
        setMessage('Your email address has been verified.');
      } catch (err) {
        if (!active) return;
        setState('error');
        setMessage(
          isApiClientError(err) ? err.message : 'Verification link is invalid or has expired.'
        );
      }
    })();

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="space-y-4 text-center" data-testid="verify-email-status">
      {state === 'success' ? (
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mint text-mint-foreground">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
      ) : state === 'error' ? (
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/15 text-destructive">
          <XCircle className="h-6 w-6" aria-hidden="true" />
        </div>
      ) : null}

      <h1 className="font-display text-xl font-extrabold text-foreground">
        {state === 'success'
          ? 'Email verified'
          : state === 'error'
            ? 'Verification failed'
            : 'Verifying email...'}
      </h1>
      <p className="text-sm text-muted-foreground">{message}</p>

      <div className="pt-2">
        <Link
          href="/login"
          className="inline-flex h-10 items-center rounded-xl bg-forest px-5 text-sm font-semibold text-white hover:bg-forest/90"
        >
          Continue to Sign in
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailContent />
    </Suspense>
  );
}

