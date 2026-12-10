'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { accountApi } from '@/features/account/api/account-api';
import { addressSchema, type AddressFormValues } from '@/features/account/schemas/account.schemas';
import type { CustomerAddress } from '@/features/account/types/account.types';
import { EmptyState } from '@/components/shared/empty-state';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

const EMPTY_FORM: AddressFormValues = {
  type: 'SHIPPING',
  isDefault: false,
  fullName: '',
  phone: '',
  addressLine: '',
  district: 'Dhaka',
  city: 'Dhaka',
  area: '',
  postalCode: '',
  landmark: '',
};

export default function AccountAddressesPage() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const addressesQuery = useQuery({
    queryKey: ['account', 'addresses'],
    queryFn: accountApi.getAddresses,
  });

  const form = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: EMPTY_FORM,
  });

  const saveMutation = useMutation({
    mutationFn: (values: AddressFormValues) =>
      editingId ? accountApi.updateAddress(editingId, values) : accountApi.createAddress(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['account', 'addresses'] });
      toast.success(editingId ? 'Address updated' : 'Address added');
      setShowForm(false);
      setEditingId(null);
      form.reset(EMPTY_FORM);
    },
    onError: () => toast.error('Could not save address'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => accountApi.deleteAddress(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['account', 'addresses'] });
      toast.success('Address removed');
    },
    onError: () => toast.error('Could not remove address'),
  });

  const defaultMutation = useMutation({
    mutationFn: (id: string) => accountApi.updateAddress(id, { isDefault: true }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['account', 'addresses'] });
      toast.success('Default address updated');
    },
  });

  function startEdit(addr: CustomerAddress) {
    setEditingId(addr.id);
    form.reset({
      type: addr.type,
      isDefault: addr.isDefault,
      fullName: addr.fullName,
      phone: addr.phone,
      addressLine: addr.addressLine,
      district: addr.district,
      city: addr.city,
      area: addr.area ?? '',
      postalCode: addr.postalCode ?? '',
      landmark: addr.landmark ?? '',
    });
    setShowForm(true);
  }

  const addresses = addressesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
          Saved Addresses
        </h1>
        <button
          type="button"
          data-testid="add-address-btn"
          onClick={() => {
            setEditingId(null);
            form.reset(EMPTY_FORM);
            setShowForm((prev) => !prev);
          }}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-forest px-4 text-sm font-semibold text-white hover:bg-forest/90"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{showForm ? 'Close form' : 'Add address'}</span>
        </button>
      </div>

      {showForm ? (
        <form
          onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))}
          data-testid="address-form"
          className="grid grid-cols-1 gap-4 rounded-2xl border border-border bg-card p-6 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <label htmlFor="addr-name" className="text-xs font-semibold">
              Full name
            </label>
            <input
              id="addr-name"
              {...form.register('fullName')}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
            {form.formState.errors.fullName ? (
              <p className="text-xs text-destructive">{form.formState.errors.fullName.message}</p>
            ) : null}
          </div>

          <div className="space-y-1">
            <label htmlFor="addr-phone" className="text-xs font-semibold">
              Phone (BD)
            </label>
            <input
              id="addr-phone"
              placeholder="017XXXXXXXX"
              {...form.register('phone')}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
            {form.formState.errors.phone ? (
              <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>
            ) : null}
          </div>

          <div className="space-y-1 sm:col-span-2">
            <label htmlFor="addr-line" className="text-xs font-semibold">
              Address line
            </label>
            <input
              id="addr-line"
              {...form.register('addressLine')}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
            {form.formState.errors.addressLine ? (
              <p className="text-xs text-destructive">{form.formState.errors.addressLine.message}</p>
            ) : null}
          </div>

          <div className="space-y-1">
            <label htmlFor="addr-district" className="text-xs font-semibold">
              District
            </label>
            <input
              id="addr-district"
              {...form.register('district')}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="addr-city" className="text-xs font-semibold">
              City / Thana
            </label>
            <input
              id="addr-city"
              {...form.register('city')}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" {...form.register('isDefault')} className="h-4 w-4 accent-forest" />
            <span>Set as default shipping address</span>
          </label>

          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={saveMutation.isPending}
              data-testid="address-submit"
              className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-forest px-5 text-sm font-semibold text-white hover:bg-forest/90"
            >
              {saveMutation.isPending ? 'Saving...' : editingId ? 'Update address' : 'Save address'}
            </button>
          </div>
        </form>
      ) : null}

      {addressesQuery.isLoading ? (
        <Skeleton className="h-36 w-full rounded-2xl" />
      ) : addresses.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-6 w-6" aria-hidden="true" />}
          title="No saved addresses"
          description="Add a shipping address for faster checkout."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {addresses.map((addr) => (
            <article
              key={addr.id}
              data-testid={`address-card-${addr.id}`}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-5"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-foreground">{addr.fullName}</p>
                  {addr.isDefault ? <Badge className="bg-forest text-white">Default</Badge> : null}
                </div>
                <p className="text-sm text-muted-foreground">{addr.addressLine}</p>
                <p className="text-xs text-muted-foreground">
                  {addr.city}, {addr.district}
                </p>
                <p className="text-xs font-mono text-muted-foreground">{addr.phone}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => startEdit(addr)}
                  className="cursor-pointer text-xs font-semibold text-forest hover:underline dark:text-primary"
                >
                  Edit
                </button>
                {!addr.isDefault ? (
                  <button
                    type="button"
                    onClick={() => defaultMutation.mutate(addr.id)}
                    className="cursor-pointer text-xs font-semibold text-muted-foreground hover:text-foreground"
                  >
                    Set default
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(addr.id)}
                  aria-label={`Delete address for ${addr.fullName}`}
                  data-testid={`delete-address-${addr.id}`}
                  className="ml-auto inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-destructive hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

