'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Hash, Package, Phone, Search, ShieldCheck } from 'lucide-react';
import { z } from 'zod';
import { isApiClientError } from '@/lib/api/api-error';
import { api } from '@/lib/api/browser-client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { useStorefrontAuth } from '@/lib/auth/storefront-auth';
import { DateText } from '@/components/shared/date-text';
import { MoneyText } from '@/components/shared/money-text';
import { Badge } from '@/components/ui/badge';

export const trackOrderSchema = z.object({
  orderNumber: z.string().trim().min(5, 'Enter a valid order number (e.g. DNO-2026-0001)'),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+?8801|01)[3-9]\d{8}$/, 'Enter a valid Bangladeshi phone number (01XXXXXXXXX)'),
});

export type TrackOrderValues = z.infer<typeof trackOrderSchema>;

export interface TrackOrderResult {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod?: string;
  totalAmount: string;
  createdAt: string;
  estimatedDelivery?: string | null;
  items?: Array<{
    productName: string;
    variantName?: string | null;
    quantity: number;
    unitPrice?: string;
    totalPrice?: string;
  }>;
  timeline?: Array<{
    status: string;
    note?: string | null;
    createdAt: string;
  }>;
}

export function TrackOrderClient() {
  const { isAuthenticated } = useStorefrontAuth();
  const [result, setResult] = useState<TrackOrderResult | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TrackOrderValues>({
    resolver: zodResolver(trackOrderSchema),
    defaultValues: { orderNumber: '', phone: '' },
  });

  async function onSubmit(values: TrackOrderValues) {
    setServerError(null);
    setResult(null);
    try {
      const res = await api.post<TrackOrderResult>(API_ENDPOINTS.ORDERS.TRACK, {
        orderNumber: values.orderNumber.trim().toUpperCase(),
        phone: values.phone.trim(),
      });
      setResult(res.data);
    } catch (err) {
      if (isApiClientError(err)) {
        if (err.statusCode === 429) {
          setServerError('Too many tracking attempts. Please wait a minute and try again.');
          return;
        }
        if (err.statusCode === 404) {
          setServerError('No order found matching the provided order number and phone number.');
          return;
        }
        setServerError(err.message);
      } else {
        setServerError('Unable to check order status right now. Please try again.');
      }
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      {/* Main Track Card (layout rhythm aligned to reference, DIANO brand tokens) */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-md)]">
        <div className="h-1.5 w-full bg-forest" />

        <div className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-col items-center space-y-2 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-forest text-white shadow-sm">
              <Package className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="font-display text-xl font-extrabold text-foreground">
              Track Your Order
            </h2>
            <p className="text-sm text-muted-foreground">
              Enter your order details below to check real-time delivery status.
            </p>
          </div>

          {/* 3-Step Visual Guide */}
          <ol className="grid grid-cols-3 gap-2 rounded-xl bg-mint/60 p-3 text-center text-xs dark:bg-muted">
            {[
              { step: '1', label: 'Order ID' },
              { step: '2', label: 'Phone number' },
              { step: '3', label: 'See status' },
            ].map((item) => (
              <li key={item.step} className="flex flex-col items-center gap-1">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-forest text-[11px] font-bold text-white">
                  {item.step}
                </span>
                <span className="font-medium text-foreground">{item.label}</span>
              </li>
            ))}
          </ol>

          {serverError ? (
            <div
              role="alert"
              data-testid="track-order-error"
              className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {serverError}
            </div>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="track-order-number" className="text-sm font-semibold text-foreground">
                Order ID
              </label>
              <div className="relative">
                <Hash
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  id="track-order-number"
                  type="text"
                  placeholder="Enter order ID (e.g. DNO-2026-0001)"
                  {...register('orderNumber')}
                  aria-invalid={Boolean(errors.orderNumber)}
                  className="h-11 w-full rounded-xl border border-input bg-background pr-3.5 pl-10 text-sm text-foreground focus:border-forest focus:outline-none"
                />
              </div>
              {errors.orderNumber ? (
                <p className="text-xs text-destructive">{errors.orderNumber.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="track-phone" className="text-sm font-semibold text-foreground">
                Phone number
              </label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  id="track-phone"
                  type="tel"
                  placeholder="Enter your phone number (01XXXXXXXXX)"
                  {...register('phone')}
                  aria-invalid={Boolean(errors.phone)}
                  className="h-11 w-full rounded-xl border border-input bg-background pr-3.5 pl-10 text-sm text-foreground focus:border-forest focus:outline-none"
                />
              </div>
              {errors.phone ? (
                <p className="text-xs text-destructive">{errors.phone.message}</p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              data-testid="track-order-submit"
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-forest px-5 text-sm font-semibold text-white transition-colors hover:bg-forest/90 disabled:opacity-60"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>{isSubmitting ? 'Checking status...' : 'Track Order'}</span>
            </button>
          </form>

          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-forest dark:text-primary" aria-hidden="true" />
            <span>Your information is safe and used only to fetch your order status.</span>
          </p>
        </div>
      </div>

      {/* Track Result Panel */}
      {result ? (
        <section
          aria-label="Order tracking result"
          data-testid="track-order-result"
          className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <p className="font-mono text-base font-extrabold text-foreground">
                {result.orderNumber}
              </p>
              <p className="text-xs text-muted-foreground">
                Placed on <DateText date={result.createdAt} /> · Payment: {result.paymentStatus}
              </p>
            </div>
            <Badge className="bg-forest text-white">{result.status}</Badge>
          </div>

          {result.timeline && result.timeline.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Status Timeline
              </h3>
              <ol className="space-y-2 border-l-2 border-forest/30 pl-4">
                {result.timeline.map((step, idx) => (
                  <li key={`${step.status}-${idx}`} className="text-sm">
                    <p className="font-semibold text-foreground">{step.status}</p>
                    {step.note ? <p className="text-xs text-muted-foreground">{step.note}</p> : null}
                    <p className="text-[11px] text-muted-foreground">
                      <DateText date={step.createdAt} />
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          {result.items && result.items.length > 0 ? (
            <div className="space-y-2 border-t border-border pt-4">
              <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Items Summary
              </h3>
              <ul className="divide-y divide-border text-sm">
                {result.items.map((item, idx) => (
                  <li key={`${item.productName}-${idx}`} className="flex justify-between py-2">
                    <span>
                      {item.productName} × {item.quantity}
                    </span>
                    {item.totalPrice ? <MoneyText amount={item.totalPrice} className="font-semibold" /> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-sm">
            <span className="font-bold text-foreground">
              Total: <MoneyText amount={result.totalAmount} />
            </span>
            {isAuthenticated ? (
              <Link
                href="/account/orders"
                className="text-xs font-semibold text-forest hover:underline dark:text-primary"
              >
                View full order in Account →
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
