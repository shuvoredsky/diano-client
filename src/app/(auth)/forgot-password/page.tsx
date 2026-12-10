'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { authApi } from '@/features/auth/api/auth-api';
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from '@/features/auth/schemas/auth.schemas';

export default function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  async function onSubmit(values: ForgotPasswordFormValues) {
    try {
      await authApi.forgotPassword(values.email);
    } catch {
      // Enumeration-safe: show identical confirmation regardless of account existence
    } finally {
      setSubmitted(true);
    }
  }

  if (submitted) {
    return (
      <div className="space-y-4 text-center" data-testid="forgot-password-success">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mint text-mint-foreground">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-xl font-extrabold text-foreground">Check your email</h1>
        <p className="text-sm text-muted-foreground">
          If an account exists for that email address, we have sent instructions to reset your
          password.
        </p>
        <Link
          href="/login"
          className="inline-flex h-10 items-center rounded-xl bg-forest px-5 text-sm font-semibold text-white hover:bg-forest/90"
        >
          Return to Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1 text-center">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
          Reset your password
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter your email and we will send you a password reset link.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="forgot-email" className="text-sm font-medium text-foreground">
            Email address
          </label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-forest focus:outline-none"
          />
          {errors.email ? <p className="text-xs text-destructive">{errors.email.message}</p> : null}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          data-testid="forgot-submit"
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-forest px-5 text-sm font-semibold text-white hover:bg-forest/90 disabled:opacity-60"
        >
          {isSubmitting ? 'Sending...' : 'Send reset link'}
        </button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Remembered your password?{' '}
        <Link href="/login" className="font-semibold text-forest hover:underline dark:text-primary">
          Sign in
        </Link>
      </p>
    </div>
  );
}

