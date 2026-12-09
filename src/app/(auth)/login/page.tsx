'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { isApiClientError } from '@/lib/api/api-error';
import { api } from '@/lib/api/browser-client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { sanitizeReturnTo } from '@/lib/auth/safe-return-to';
import { consumePendingGuestIntent } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/components/auth-provider';
import { loginSchema, type LoginFormValues } from '@/features/auth/schemas/auth.schemas';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const returnTo = sanitizeReturnTo(searchParams.get('returnTo'), '/account');

  useEffect(() => {
    if (isAuthenticated) {
      router.replace(returnTo);
    }
  }, [isAuthenticated, returnTo, router]);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginFormValues) {
    setFormError(null);
    try {
      await login(values);

      // Complete pending non-PII guest wishlist intent once if present
      const pending = consumePendingGuestIntent();
      if (pending?.type === 'wishlist' && pending.variantId) {
        try {
          await api.post(API_ENDPOINTS.WISHLIST.ITEMS, { variantId: pending.variantId });
          toast.success('Saved item to your wishlist');
        } catch {
          // ignore if already saved or unavailable
        }
      }

      toast.success('Signed in successfully');
      router.replace(returnTo);
    } catch (err) {
      if (isApiClientError(err)) {
        if (err.statusCode === 429) {
          setFormError('Too many login attempts. Please wait a moment and try again.');
          return;
        }
        if (Array.isArray(err.errors)) {
          for (const fieldErr of err.errors) {
            if (fieldErr.field === 'email' || fieldErr.field === 'password') {
              setError(fieldErr.field, { message: fieldErr.message });
            }
          }
        }
        setFormError(err.message);
      } else {
        setFormError('Unable to sign in right now. Please try again.');
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1 text-center">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
          Sign in to DIANO
        </h1>
        <p className="text-sm text-muted-foreground">
          Access your orders, saved addresses, wishlist, and reviews.
        </p>
      </div>

      {/* Email live / Phone feature-flagged OFF (GAP-C1/C2) */}
      <div role="tablist" aria-label="Sign in method" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        <button
          type="button"
          role="tab"
          aria-selected="true"
          className="h-9 rounded-lg bg-card text-xs font-semibold text-foreground shadow-xs"
        >
          Email
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="false"
          disabled
          title="Phone login is coming soon"
          className="h-9 cursor-not-allowed rounded-lg text-xs font-medium text-muted-foreground opacity-60"
        >
          Phone (Coming soon)
        </button>
      </div>

      {formError ? (
        <div
          role="alert"
          data-testid="login-error"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {formError}
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="login-email" className="text-sm font-medium text-foreground">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            aria-invalid={Boolean(errors.email)}
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-forest focus:outline-none"
          />
          {errors.email ? (
            <p className="text-xs text-destructive">{errors.email.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="text-sm font-medium text-foreground">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-forest hover:underline dark:text-primary"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              {...register('password')}
              aria-invalid={Boolean(errors.password)}
              className="h-11 w-full rounded-xl border border-input bg-background pr-11 pl-3.5 text-sm text-foreground focus:border-forest focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-mint hover:text-foreground"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password ? (
            <p className="text-xs text-destructive">{errors.password.message}</p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          data-testid="login-submit"
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-forest px-5 text-sm font-semibold text-white transition-colors hover:bg-forest/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        New to DIANO?{' '}
        <Link
          href={returnTo !== '/account' ? `/register?returnTo=${encodeURIComponent(returnTo)}` : '/register'}
          className="font-semibold text-forest hover:underline dark:text-primary"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginFormContent />
    </Suspense>
  );
}
