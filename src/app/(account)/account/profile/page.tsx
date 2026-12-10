'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { isApiClientError } from '@/lib/api/api-error';
import { authApi } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/components/auth-provider';
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from '@/features/auth/schemas/auth.schemas';
import { accountApi } from '@/features/account/api/account-api';
import {
  profileSchema,
  type ProfileFormValues,
} from '@/features/account/schemas/account.schemas';
import { DateText } from '@/components/shared/date-text';
import { Skeleton } from '@/components/ui/skeleton';

export default function AccountProfilePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { logout } = useAuth();
  const [deleteConfirm, setDeleteConfirm] = useState('');

  const profileQuery = useQuery({
    queryKey: ['account', 'profile'],
    queryFn: accountApi.getProfile,
  });

  const historyQuery = useQuery({
    queryKey: ['account', 'login-history'],
    queryFn: accountApi.getLoginHistory,
  });

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    values: {
      name: profileQuery.data?.name ?? '',
      phone: profileQuery.data?.phone ?? '',
      gender: profileQuery.data?.gender ?? '',
    },
  });

  const passwordForm = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const updateProfileMutation = useMutation({
    mutationFn: (values: ProfileFormValues) =>
      accountApi.updateProfile({
        name: values.name,
        phone: values.phone?.trim() || undefined,
        gender: values.gender ? values.gender : undefined,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['account', 'profile'], updated);
      toast.success('Profile updated');
    },
    onError: (err) => {
      toast.error(isApiClientError(err) ? err.message : 'Failed to update profile');
    },
  });

  async function onPasswordSubmit(values: ChangePasswordFormValues) {
    try {
      await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      passwordForm.reset();
      toast.success('Password changed successfully');
    } catch (err) {
      toast.error(isApiClientError(err) ? err.message : 'Failed to change password');
    }
  }

  async function handleExportData() {
    try {
      await accountApi.requestDataExport();
      toast.success('Data export requested. Check your email.');
    } catch {
      toast.error('Could not request data export.');
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirm !== 'DELETE') return;
    try {
      await accountApi.deleteAccount();
      await logout();
      toast.success('Account deleted');
      router.push('/');
    } catch {
      toast.error('Unable to delete account right now.');
    }
  }

  if (profileQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
        Profile &amp; Security
      </h1>

      {/* Profile Form */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-4 font-display text-base font-bold text-foreground">Personal Info</h2>
        <form
          onSubmit={profileForm.handleSubmit((v) => updateProfileMutation.mutate(v))}
          className="grid max-w-lg gap-4"
        >
          <div className="space-y-1.5">
            <label htmlFor="prof-name" className="text-sm font-medium">
              Full name
            </label>
            <input
              id="prof-name"
              {...profileForm.register('name')}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
            {profileForm.formState.errors.name ? (
              <p className="text-xs text-destructive">{profileForm.formState.errors.name.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-phone" className="text-sm font-medium">
              Phone (BD)
            </label>
            <input
              id="prof-phone"
              placeholder="017XXXXXXXX"
              {...profileForm.register('phone')}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
            {profileForm.formState.errors.phone ? (
              <p className="text-xs text-destructive">{profileForm.formState.errors.phone.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-gender" className="text-sm font-medium">
              Gender
            </label>
            <select
              id="prof-gender"
              {...profileForm.register('gender')}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="">Prefer not to say</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={updateProfileMutation.isPending}
            className="inline-flex h-10 w-fit cursor-pointer items-center rounded-xl bg-forest px-5 text-sm font-semibold text-white hover:bg-forest/90 disabled:opacity-60"
          >
            {updateProfileMutation.isPending ? 'Saving...' : 'Save changes'}
          </button>
        </form>
      </section>

      {/* Change Password */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-4 font-display text-base font-bold text-foreground">Change Password</h2>
        <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} className="grid max-w-lg gap-4">
          <div className="space-y-1">
            <label htmlFor="cur-pw" className="text-sm font-medium">
              Current password
            </label>
            <input
              id="cur-pw"
              type="password"
              {...passwordForm.register('currentPassword')}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="new-pw" className="text-sm font-medium">
              New password
            </label>
            <input
              id="new-pw"
              type="password"
              {...passwordForm.register('newPassword')}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
            {passwordForm.formState.errors.newPassword ? (
              <p className="text-xs text-destructive">
                {passwordForm.formState.errors.newPassword.message}
              </p>
            ) : null}
          </div>
          <div className="space-y-1">
            <label htmlFor="conf-pw" className="text-sm font-medium">
              Confirm new password
            </label>
            <input
              id="conf-pw"
              type="password"
              {...passwordForm.register('confirmPassword')}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
            {passwordForm.formState.errors.confirmPassword ? (
              <p className="text-xs text-destructive">
                {passwordForm.formState.errors.confirmPassword.message}
              </p>
            ) : null}
          </div>
          <button
            type="submit"
            disabled={passwordForm.formState.isSubmitting}
            className="inline-flex h-10 w-fit cursor-pointer items-center rounded-xl bg-forest px-5 text-sm font-semibold text-white hover:bg-forest/90 disabled:opacity-60"
          >
            Update password
          </button>
        </form>
      </section>

      {/* Login History & GDPR */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <h2 className="font-display text-base font-bold text-foreground">
          Recent Sign-ins &amp; Privacy
        </h2>
        {(historyQuery.data ?? []).length > 0 ? (
          <ul className="divide-y divide-border text-xs text-muted-foreground">
            {(historyQuery.data ?? []).slice(0, 5).map((entry) => (
              <li key={entry.id} className="flex justify-between py-2">
                <span className="truncate">{entry.userAgent || 'Browser session'}</span>
                <DateText date={entry.createdAt} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">No recent sign-in records available.</p>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <button
            type="button"
            onClick={handleExportData}
            className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-border px-3.5 text-xs font-semibold hover:bg-mint"
          >
            Request data export
          </button>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder='Type "DELETE" to remove account'
              aria-label="Confirm account deletion"
              className="h-9 rounded-lg border border-destructive/40 bg-background px-3 text-xs"
            />
            <button
              type="button"
              disabled={deleteConfirm !== 'DELETE'}
              onClick={handleDeleteAccount}
              className="inline-flex h-9 cursor-pointer items-center rounded-lg bg-destructive px-3.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Delete account
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

