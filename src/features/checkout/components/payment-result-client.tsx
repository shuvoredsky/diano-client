'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Clock, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { isApiClientError } from '@/lib/api/api-error';
import { useAuth } from '@/features/auth/components/auth-provider';
import { checkoutApi } from '../api/checkout-api';
import { isAllowedGatewayUrl } from '../lib/checkout-helpers';
import type { PaymentStatusResult } from '../types/checkout.types';

const BACKOFF_MS = [1500, 2500, 4000];
const PAID_STATUSES = new Set(['PAID', 'COMPLETED']);
const PENDING_STATUSES = new Set(['INITIATED', 'PENDING', 'PROCESSING']);

export function PaymentResultClient() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const [orderId] = useState<string | null>(() => searchParams.get('orderId'));

  const [statusData, setStatusData] = useState<PaymentStatusResult | null>(null);
  const [loading, setLoading] = useState(Boolean(orderId));
  const [pollingDone, setPollingDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  // Strip query parameters from URL immediately after reading
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', '/payment/result');
    }
  }, []);

  // Fetch authoritative payment status from server (NEVER trust URL status param)
  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function pollStatus(attempt: number) {
      try {
        const result = await checkoutApi.getPaymentStatus(orderId as string);
        if (cancelled) return;
        setStatusData(result);
        setLoading(false);

        const normalized = String(result.paymentStatus ?? '').toUpperCase();
        if (PAID_STATUSES.has(normalized)) {
          void queryClient.invalidateQueries({ queryKey: ['cart'] });
          void queryClient.invalidateQueries({ queryKey: ['account', 'orders'] });
          return;
        }

        if (PENDING_STATUSES.has(normalized) && attempt < BACKOFF_MS.length) {
          timer = setTimeout(() => {
            void pollStatus(attempt + 1);
          }, BACKOFF_MS[attempt]);
          return;
        }

        if (PENDING_STATUSES.has(normalized)) {
          setPollingDone(true);
        }
      } catch (err) {
        if (cancelled) return;
        setLoading(false);
        setError(
          isApiClientError(err)
            ? err.message
            : 'Unable to verify payment status right now. Please check your order.'
        );
      }
    }

    void pollStatus(0);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [orderId, queryClient]);

  async function handleRetryPayment() {
    if (!orderId || retrying) return;
    setRetrying(true);
    setError(null);
    try {
      const payment = await checkoutApi.initiatePayment(orderId);
      if (!isAllowedGatewayUrl(payment.gatewayUrl)) {
        setError('Payment gateway URL failed security validation.');
        return;
      }
      window.location.assign(payment.gatewayUrl);
    } catch (err) {
      setError(isApiClientError(err) ? err.message : 'Unable to initiate payment retry.');
    } finally {
      setRetrying(false);
    }
  }

  if (!orderId) {
    return (
      <div
        data-testid="payment-result-missing"
        className="mx-auto max-w-lg rounded-2xl border border-border bg-card p-8 text-center shadow-[var(--shadow-sm)]"
      >
        <h1 className="font-display text-xl font-extrabold text-foreground">
          Payment Verification Unavailable
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          No order reference was found. You can check any order status using Track Order.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/track-order"
            className="inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            Track Order
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-xl border border-border px-5 text-sm font-semibold text-foreground"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        data-testid="payment-result-loading"
        className="mx-auto max-w-lg rounded-2xl border border-border bg-card p-8 text-center shadow-[var(--shadow-sm)]"
      >
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" aria-hidden="true" />
        <h1 className="mt-4 font-display text-xl font-bold text-foreground">
          Verifying Payment with Server...
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Please wait while we confirm your transaction status.
        </p>
      </div>
    );
  }

  const normalized = String(statusData?.paymentStatus ?? '').toUpperCase();
  const isPaid = PAID_STATUSES.has(normalized);
  const isPending = PENDING_STATUSES.has(normalized);

  return (
    <div
      data-testid="payment-result-card"
      data-payment-status={normalized || 'ERROR'}
      className="mx-auto max-w-lg space-y-5 rounded-2xl border border-border bg-card p-8 text-center shadow-[var(--shadow-md)]"
    >
      {error && !statusData ? (
        <>
          <XCircle className="mx-auto h-12 w-12 text-destructive" aria-hidden="true" />
          <h1 className="font-display text-2xl font-extrabold text-foreground">
            Could Not Verify Payment
          </h1>
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        </>
      ) : isPaid ? (
        <>
          <CheckCircle2 className="mx-auto h-12 w-12 text-forest dark:text-primary" aria-hidden="true" />
          <h1 className="font-display text-2xl font-extrabold text-foreground">
            Payment Confirmed
          </h1>
          <p className="text-sm text-muted-foreground">
            Thank you! Your payment has been verified by our server and your order is confirmed.
          </p>
          {statusData?.orderNumber ? (
            <p className="font-mono text-sm font-bold text-foreground">
              Order: {statusData.orderNumber}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/order/confirmation"
              className="inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              View Order Confirmation
            </Link>
            {isAuthenticated ? (
              <Link
                href={`/account/orders/${encodeURIComponent(orderId)}`}
                className="inline-flex h-10 items-center rounded-xl border border-border px-5 text-sm font-semibold"
              >
                Order Details
              </Link>
            ) : (
              <Link
                href="/track-order"
                className="inline-flex h-10 items-center rounded-xl border border-border px-5 text-sm font-semibold"
              >
                Track Order
              </Link>
            )}
          </div>
        </>
      ) : isPending ? (
        <>
          <Clock className="mx-auto h-12 w-12 text-forest dark:text-primary" aria-hidden="true" />
          <h1 className="font-display text-2xl font-extrabold text-foreground">
            {pollingDone ? 'We Are Still Confirming Your Payment' : 'Confirming Payment...'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {pollingDone
              ? 'Your bank or gateway has not finalized confirmation yet. Please check your order status shortly.'
              : 'Waiting for final confirmation from the payment gateway...'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href={isAuthenticated ? `/account/orders/${encodeURIComponent(orderId)}` : '/track-order'}
              className="inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              Check Your Order
            </Link>
          </div>
        </>
      ) : (
        <>
          <XCircle className="mx-auto h-12 w-12 text-destructive" aria-hidden="true" />
          <h1 className="font-display text-2xl font-extrabold text-foreground">
            {normalized === 'CANCELLED' ? 'Payment Cancelled' : 'Payment Failed'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {normalized === 'CANCELLED'
              ? 'You cancelled the online payment before completion. You can retry payment now.'
              : 'The payment could not be completed. No funds were captured by DIANO.'}
          </p>
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              disabled={retrying}
              onClick={() => void handleRetryPayment()}
              data-testid="retry-payment-btn"
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-55"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>{retrying ? 'Redirecting...' : 'Retry Payment'}</span>
            </button>
            <Link
              href="/track-order"
              className="inline-flex h-10 items-center rounded-xl border border-border px-5 text-sm font-semibold"
            >
              Track Order
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
