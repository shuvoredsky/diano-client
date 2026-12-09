'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { isApiClientError } from '@/lib/api/api-error';
import { sanitizeReturnTo } from '@/lib/auth/safe-return-to';
import { useAuth } from '@/features/auth/components/auth-provider';
import { registerSchema, type RegisterFormValues } from '@/features/auth/schemas/auth.schemas';

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, register: registerAccount } = useAuth();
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
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', phone: '', password: '', confirmPassword: '' },
  });

  async function onSubmit(values: RegisterFormValues) {
    setFormError(null);
    try {
      await registerAccount({
        name: values.name,
        email: values.email,
        password: values.password,
        phone: values.phone?.trim() || undefined,
      });
      toast.success('Account created successfully');
      router.replace(returnTo);
    } catch (err) {
      if (isApiClientError(err)) {
        if (Array.isArray(err.errors)) {
          for (const fieldErr of err.errors) {
            if (
              fieldErr.field === 'name' ||
              fieldErr.field === 'email' ||
              fieldErr.field === 'phone' ||
              fieldErr.field === 'password'
            ) {
              setError(fieldErr.field, { message: fieldErr.message });
            }
          }
        }
        setFormError(err.message);
      } else {
        setFormError('Unable to create your account right now.');
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1 text-center">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
          Create your account
        </h1>
        <p className="text-sm text-muted-foreground">
          Join DIANO for faster order tracking, saved addresses, and wishlists.
        </p>
      </div>

      <div role="tablist" aria-label="Registration method" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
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
          title="Phone registration is coming soon"
          className="h-9 cursor-not-allowed rounded-lg text-xs font-medium text-muted-foreground opacity-60"
        >
          Phone (Coming soon)
        </button>
      </div>

      {formError ? (
        <div
          role="alert"
          data-testid="register-error"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {formError}
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="reg-name" className="text-sm font-medium text-foreground">
            Full name
          </label>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            {...register('name')}
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-forest focus:outline-none"
          />
          {errors.name ? <p className="text-xs text-destructive">{errors.name.message}</p> : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-email" className="text-sm font-medium text-foreground">
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-forest focus:outline-none"
          />
          {errors.email ? <p className="text-xs text-destructive">{errors.email.message}</p> : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-phone" className="text-sm font-medium text-foreground">
            Phone number <span className="text-xs text-muted-foreground">(optional, BD)</span>
          </label>
          <input
            id="reg-phone"
            type="tel"
            autoComplete="tel"
            placeholder="017XXXXXXXX"
            {...register('phone')}
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-forest focus:outline-none"
          />
          {errors.phone ? <p className="text-xs text-destructive">{errors.phone.message}</p> : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-password" className="text-sm font-medium text-foreground">
            Password
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              {...register('password')}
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
          <p className="text-[11px] text-muted-foreground">
            Min 8 chars with uppercase, lowercase, number, and symbol.
          </p>
          {errors.password ? (
            <p className="text-xs text-destructive">{errors.password.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-confirm" className="text-sm font-medium text-foreground">
            Confirm password
          </label>
          <input
            id="reg-confirm"
            type={showPassword ? 'text' : 'password'}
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
          disabled={isSubmitting}
          data-testid="register-submit"
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-forest px-5 text-sm font-semibold text-white transition-colors hover:bg-forest/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link
          href={returnTo !== '/account' ? `/login?returnTo=${encodeURIComponent(returnTo)}` : '/login'}
          className="font-semibold text-forest hover:underline dark:text-primary"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterFormContent />
    </Suspense>
  );
}
