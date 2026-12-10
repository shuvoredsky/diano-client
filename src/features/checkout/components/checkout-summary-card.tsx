'use client';

import { useState, type FormEvent } from 'react';
import { Loader2, ShieldCheck, Tag, X } from 'lucide-react';
import { MoneyText } from '@/components/shared/money-text';
import { Skeleton } from '@/components/ui/skeleton';
import type { CheckoutSessionSummaryDto } from '../types/checkout.types';

export interface CheckoutSummaryCardProps {
  session: CheckoutSessionSummaryDto;
  recomputing?: boolean;
  couponError?: string | null;
  couponBusy?: boolean;
  onApplyCoupon: (code: string) => Promise<void>;
  onRemoveCoupon: () => Promise<void>;
  canPlaceOrder: boolean;
  placingOrder: boolean;
  onPlaceOrder: () => void;
}

export function CheckoutSummaryCard({
  session,
  recomputing = false,
  couponError,
  couponBusy = false,
  onApplyCoupon,
  onRemoveCoupon,
  canPlaceOrder,
  placingOrder,
  onPlaceOrder,
}: CheckoutSummaryCardProps) {
  const [couponInput, setCouponInput] = useState('');

  async function handleCouponSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = couponInput.trim();
    if (!trimmed) return;
    await onApplyCoupon(trimmed);
  }

  return (
    <aside
      aria-label="Order summary"
      data-testid="checkout-summary"
      className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-sm)] lg:sticky lg:top-8"
    >
      <h2 className="font-display text-lg font-bold text-foreground">Order Summary</h2>

      {/* Server-calculated totals only — never computed client-side */}
      {recomputing ? (
        <div className="space-y-2 py-3">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-7 w-full" />
        </div>
      ) : (
        <dl
          aria-live="polite"
          className="space-y-2.5 border-y border-border py-4 text-sm"
        >
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal ({session.items.length} items)</dt>
            <dd data-testid="summary-subtotal" className="font-semibold text-foreground">
              <MoneyText amount={session.totals.subtotal} />
            </dd>
          </div>

          <div className="flex justify-between">
            <dt className="text-muted-foreground">Delivery Charge</dt>
            <dd data-testid="summary-shipping" className="font-semibold text-foreground">
              {session.deliveryMethod ? (
                <MoneyText amount={session.totals.shippingCharge} />
              ) : (
                <span className="text-xs text-muted-foreground">Select delivery method</span>
              )}
            </dd>
          </div>

          {session.totals.discount && session.totals.discount !== '0.00' && session.totals.discount !== '0' ? (
            <div className="flex justify-between text-forest dark:text-primary">
              <dt>Coupon Discount</dt>
              <dd data-testid="summary-discount" className="font-semibold">
                -<MoneyText amount={session.totals.discount} />
              </dd>
            </div>
          ) : null}

          <div className="flex items-center justify-between border-t border-border pt-3 text-base">
            <dt className="font-bold text-foreground">Grand Total</dt>
            <dd data-testid="summary-grand-total" className="text-lg font-extrabold text-forest dark:text-primary">
              <MoneyText amount={session.totals.grandTotal} />
            </dd>
          </div>
        </dl>
      )}

      {/* Coupon apply / remove */}
      <div className="space-y-2">
        {session.couponCode ? (
          <div
            data-testid="applied-coupon-pill"
            className="flex items-center justify-between rounded-xl border border-primary/30 bg-mint/60 px-3 py-2 text-xs font-semibold text-mint-foreground"
          >
            <span className="inline-flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{session.couponCode} applied</span>
            </span>
            <button
              type="button"
              disabled={couponBusy}
              onClick={() => void onRemoveCoupon()}
              aria-label="Remove coupon"
              data-testid="remove-coupon-btn"
              className="cursor-pointer rounded p-0.5 hover:bg-background/60"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleCouponSubmit(e)} className="flex gap-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              placeholder="Coupon code (optional)"
              aria-label="Coupon code"
              data-testid="coupon-input"
              className="h-10 min-w-0 flex-1 rounded-xl border border-input bg-background px-3 text-sm text-foreground uppercase placeholder:normal-case focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={couponBusy || !couponInput.trim()}
              data-testid="apply-coupon-btn"
              className="inline-flex h-10 shrink-0 cursor-pointer items-center rounded-xl border border-primary bg-primary/10 px-4 text-xs font-semibold text-forest transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-55 dark:text-primary"
            >
              {couponBusy ? 'Applying...' : 'Apply'}
            </button>
          </form>
        )}
        {couponError ? (
          <p role="alert" data-testid="coupon-error" className="text-xs text-destructive">
            {couponError}
          </p>
        ) : null}
      </div>

      {/* Place Order CTA */}
      <button
        type="button"
        disabled={!canPlaceOrder || placingOrder || recomputing}
        onClick={onPlaceOrder}
        data-testid="place-order-btn"
        className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-55"
      >
        {placingOrder ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        <span>
          {placingOrder
            ? 'Processing order...'
            : session.paymentMethod.selected === 'SSLCOMMERZ'
              ? 'Confirm & Pay Online'
              : 'Confirm Order'}
        </span>
      </button>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest dark:text-primary" aria-hidden="true" />
        <span>
          All payable totals are verified by the DIANO server. Supports Cash on Delivery (COD) &amp;
          SSLCOMMERZ.
        </span>
      </p>
    </aside>
  );
}

