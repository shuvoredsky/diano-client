'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { isApiClientError } from '@/lib/api/api-error';
import { authApi } from '@/features/auth/api/auth-api';
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/features/auth/schemas/auth.schemas';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const [token] = useState(() => searchParams.get('token')?.trim() ?? '');
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Strip sensitive reset token from browser URL immediately after reading
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('token=')) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, newPassword: '', confirmPassword: '' },
  });

  async function onSubmit(values: ResetPasswordFormValues) {
    setFormError(null);
    try {
      await authApi.resetPassword({
        token: values.token,
        newPassword: values.newPassword,
      });
      setDone(true);
    } catch (err) {
      setFormError(
        isApiClientError(err) ? err.message : 'Unable to reset password. The link may have expired.'
      );
    }
  }

  if (done) {
    return (
      <div className="space-y-4 text-center" data-testid="reset-password-success">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mint text-mint-foreground">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-xl font-extrabold text-foreground">Password updated</h1>
        <p className="text-sm text-muted-foreground">
          You can now sign in with your new password.
        </p>
        <Link
          href="/login"
          className="inline-flex h-10 items-center rounded-xl bg-forest px-5 text-sm font-semibold text-white hover:bg-forest/90"
        >
          Go to Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1 text-center">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
          Choose a new password
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter a strong password to complete your reset.
        </p>
      </div>

      {!token ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          Reset token is missing. Please request a fresh reset link.
        </div>
      ) : null}

      {formError ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {formError}
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <input type="hidden" {...register('token')} />

        <div className="space-y-1.5">
          <label htmlFor="reset-new-pw" className="text-sm font-medium text-foreground">
            New password
          </label>
          <input
            id="reset-new-pw"
            type="password"
            autoComplete="new-password"
            {...register('newPassword')}
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-forest focus:outline-none"
          />
          {errors.newPassword ? (
            <p className="text-xs text-destructive">{errors.newPassword.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reset-confirm-pw" className="text-sm font-medium text-foreground">
            Confirm new password
          </label>
          <input
            id="reset-confirm-pw"
            type="password"
            autoComplete="new-password"
            {...register('confirmPassword')}
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-forest focus:outline-none"
          />
          {errors.confirmPassword ? (
            <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || !token}
          data-testid="reset-submit"
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-forest px-5 text-sm font-semibold text-white hover:bg-forest/90 disabled:opacity-60"
        >
          {isSubmitting ? 'Updating...' : 'Update password'}
        </button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordContent />
    </Suspense>
  );
}

