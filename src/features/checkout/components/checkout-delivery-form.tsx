'use client';

import type { FormEvent } from 'react';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { MapPin, User } from 'lucide-react';
import type { CheckoutFormValues, SavedCheckoutAddress } from '../hooks/use-checkout-session';

export interface CheckoutDeliveryFormProps {
  register: UseFormRegister<CheckoutFormValues>;
  errors: FieldErrors<CheckoutFormValues>;
  savedAddresses: SavedCheckoutAddress[];
  recomputing: boolean;
  onSelectSavedAddress: (addr: SavedCheckoutAddress) => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

export function CheckoutDeliveryForm({
  register,
  errors,
  savedAddresses,
  recomputing,
  onSelectSavedAddress,
  onSubmit,
}: CheckoutDeliveryFormProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-sm)] sm:p-6">
      <h2 className="mb-4 inline-flex items-center gap-2 font-display text-base font-bold text-foreground">
        <User className="h-4 w-4 text-forest dark:text-primary" aria-hidden="true" />
        <span>Delivery Information</span>
      </h2>

      {savedAddresses.length > 0 ? (
        <div className="mb-4 flex flex-wrap gap-2">
          {savedAddresses.map((addr) => (
            <button
              key={addr.id}
              type="button"
              onClick={() => onSelectSavedAddress(addr)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium hover:border-primary hover:bg-mint/60"
            >
              <MapPin className="h-3.5 w-3.5 text-forest dark:text-primary" aria-hidden="true" />
              <span>
                {addr.district}: {addr.addressLine.slice(0, 28)}
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
        <div className="space-y-1">
          <label htmlFor="chk-name" className="text-xs font-semibold text-foreground">
            Full Name *
          </label>
          <input
            id="chk-name"
            {...register('name')}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'chk-name-error' : undefined}
            placeholder="Enter your full name"
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm focus:border-primary focus:outline-none"
          />
          {errors.name ? (
            <p id="chk-name-error" className="text-xs text-destructive">
              {errors.name.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1">
          <label htmlFor="chk-phone" className="text-xs font-semibold text-foreground">
            Mobile Number (BD) *
          </label>
          <input
            id="chk-phone"
            type="tel"
            {...register('phone')}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'chk-phone-error' : undefined}
            placeholder="01XXXXXXXXX"
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm focus:border-primary focus:outline-none"
          />
          {errors.phone ? (
            <p id="chk-phone-error" className="text-xs text-destructive">
              {errors.phone.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="chk-email" className="text-xs font-semibold text-foreground">
            Email (optional, for order updates)
          </label>
          <input
            id="chk-email"
            type="email"
            {...register('email')}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'chk-email-error' : undefined}
            placeholder="you@example.com"
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm focus:border-primary focus:outline-none"
          />
          {errors.email ? (
            <p id="chk-email-error" className="text-xs text-destructive">
              {errors.email.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="chk-address" className="text-xs font-semibold text-foreground">
            Full Street Address *
          </label>
          <textarea
            id="chk-address"
            rows={2}
            {...register('address')}
            aria-invalid={Boolean(errors.address)}
            aria-describedby={errors.address ? 'chk-address-error' : undefined}
            placeholder="House, Road, Block, Apartment"
            className="w-full rounded-xl border border-input bg-background p-3 text-sm focus:border-primary focus:outline-none"
          />
          {errors.address ? (
            <p id="chk-address-error" className="text-xs text-destructive">
              {errors.address.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1">
          <label htmlFor="chk-district" className="text-xs font-semibold text-foreground">
            District *
          </label>
          <input
            id="chk-district"
            {...register('district')}
            aria-invalid={Boolean(errors.district)}
            aria-describedby={errors.district ? 'chk-district-error' : undefined}
            placeholder="e.g. Dhaka, Chattogram"
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm focus:border-primary focus:outline-none"
          />
          {errors.district ? (
            <p id="chk-district-error" className="text-xs text-destructive">
              {errors.district.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1">
          <label htmlFor="chk-area" className="text-xs font-semibold text-foreground">
            Area / Thana *
          </label>
          <input
            id="chk-area"
            {...register('area')}
            aria-invalid={Boolean(errors.area)}
            aria-describedby={errors.area ? 'chk-area-error' : undefined}
            placeholder="e.g. Banani, Dhanmondi"
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm focus:border-primary focus:outline-none"
          />
          {errors.area ? (
            <p id="chk-area-error" className="text-xs text-destructive">
              {errors.area.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="chk-notes" className="text-xs font-semibold text-foreground">
            Order Notes (optional)
          </label>
          <textarea
            id="chk-notes"
            rows={2}
            {...register('customerNotes')}
            aria-invalid={Boolean(errors.customerNotes)}
            aria-describedby={errors.customerNotes ? 'chk-notes-error' : undefined}
            placeholder="Any delivery instructions"
            className="w-full rounded-xl border border-input bg-background p-3 text-sm focus:border-primary focus:outline-none"
          />
          {errors.customerNotes ? (
            <p id="chk-notes-error" className="text-xs text-destructive">
              {errors.customerNotes.message}
            </p>
          ) : null}
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground sm:col-span-2">
          <input
            type="checkbox"
            {...register('consentForRecovery')}
            className="h-4 w-4 rounded accent-primary"
          />
          <span>Save my checkout progress so I can finish later if interrupted</span>
        </label>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={recomputing}
            data-testid="checkout-save-details-btn"
            className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-primary bg-primary/10 px-4 text-xs font-semibold text-forest hover:bg-primary hover:text-primary-foreground dark:text-primary"
          >
            {recomputing ? 'Updating delivery options...' : 'Continue to Delivery Options'}
          </button>
        </div>
      </form>
    </section>
  );
}
