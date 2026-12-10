'use client';

import { CreditCard, Truck } from 'lucide-react';
import { MoneyText } from '@/components/shared/money-text';
import type {
  CheckoutSessionSummaryDto,
  PaymentMethodProvider,
  ShippingMethodOption,
} from '../types/checkout.types';

export interface CheckoutMethodCardsProps {
  session: CheckoutSessionSummaryDto;
  shippingMethods: ShippingMethodOption[];
  onSelectDelivery: (code: string) => void;
  onSelectPayment: (provider: PaymentMethodProvider) => void;
}

export function CheckoutMethodCards({
  session,
  shippingMethods,
  onSelectDelivery,
  onSelectPayment,
}: CheckoutMethodCardsProps) {
  return (
    <>
      {/* Delivery Method Card */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-sm)] sm:p-6">
        <h2 className="mb-3 inline-flex items-center gap-2 font-display text-base font-bold text-foreground">
          <Truck className="h-4 w-4 text-forest dark:text-primary" aria-hidden="true" />
          <span>Delivery Method</span>
        </h2>

        <div role="radiogroup" aria-label="Delivery method" className="space-y-2.5">
          {shippingMethods.map((method) => {
            const selected = session.deliveryMethod?.code === method.code;
            return (
              <label
                key={method.code}
                data-testid={`delivery-option-${method.code}`}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                  selected
                    ? 'border-primary bg-mint/50'
                    : 'border-border bg-background hover:border-primary/50'
                }`}
              >
                <span className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="deliveryMethod"
                    checked={selected}
                    onChange={() => onSelectDelivery(method.code)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-foreground">
                      {method.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {method.estimatedDays}
                    </span>
                  </span>
                </span>
                <span className="text-sm font-bold text-forest dark:text-primary">
                  {method.isFree ? 'Free' : <MoneyText amount={method.charge} />}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Payment Method Card (COD + SSLCOMMERZ ONLY) */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-sm)] sm:p-6">
        <h2 className="mb-3 inline-flex items-center gap-2 font-display text-base font-bold text-foreground">
          <CreditCard className="h-4 w-4 text-forest dark:text-primary" aria-hidden="true" />
          <span>Payment Method</span>
        </h2>

        <div
          role="radiogroup"
          aria-label="Payment method"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          {(['COD', 'SSLCOMMERZ'] as const).map((provider) => {
            const available = session.paymentMethod.availableProviders.includes(provider);
            const selected = (session.paymentMethod.selected ?? 'COD') === provider;
            return (
              <label
                key={provider}
                data-testid={`payment-option-${provider}`}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                  selected ? 'border-primary bg-mint/50' : 'border-border bg-background'
                } ${!available ? 'cursor-not-allowed opacity-50' : ''}`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  disabled={!available}
                  checked={selected}
                  onChange={() => onSelectPayment(provider)}
                  className="mt-1 h-4 w-4 accent-primary"
                />
                <span>
                  <span className="block text-sm font-bold text-foreground">
                    {provider === 'COD' ? 'Cash on Delivery (COD)' : 'Online Payment (SSLCOMMERZ)'}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {provider === 'COD'
                      ? 'Pay in cash when your order arrives.'
                      : 'bKash, Nagad, Visa, Mastercard via SSLCOMMERZ.'}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </section>
    </>
  );
}

