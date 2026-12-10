'use client';

import { useEffect, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { CheckCircle2, PackageSearch, ShoppingBag } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/components/auth-provider';
import { Badge } from '@/components/ui/badge';
import { MoneyText } from '@/components/shared/money-text';
import {
  readOrderConfirmationSnapshot,
  type OrderConfirmationSnapshot,
} from '../lib/checkout-helpers';

const subscribeNoop = () => () => {};
let cachedSnapshotRaw: string | null | undefined;
let cachedSnapshotVal: OrderConfirmationSnapshot | null = null;

function getClientConfirmationSnapshot(): OrderConfirmationSnapshot | null {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem('diano_order_confirmation');
  if (raw !== cachedSnapshotRaw) {
    cachedSnapshotRaw = raw;
    cachedSnapshotVal = readOrderConfirmationSnapshot();
  }
  return cachedSnapshotVal;
}

export function OrderConfirmationClient() {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const snapshot = useSyncExternalStore(
    subscribeNoop,
    getClientConfirmationSnapshot,
    () => null
  );

  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: ['cart'] });
  }, [queryClient]);

  if (!snapshot) {
    return (
      <div
        data-testid="order-confirmation-fallback"
        className="mx-auto max-w-lg space-y-4 rounded-2xl border border-border bg-card p-8 text-center shadow-[var(--shadow-sm)]"
      >
        <PackageSearch className="mx-auto h-11 w-11 text-forest dark:text-primary" aria-hidden="true" />
        <h1 className="font-display text-2xl font-extrabold text-foreground">
          Looking for Your Order?
        </h1>
        <p className="text-sm text-muted-foreground">
          For your privacy, guest order confirmation details are kept only for your active browser
          session. You can check your order anytime using your Order ID and phone number.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/track-order"
            className="inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            Track Order
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-xl border border-border px-5 text-sm font-semibold"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="order-confirmation-card"
      className="mx-auto max-w-2xl space-y-6 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-md)] sm:p-8"
    >
      <div className="flex flex-col items-center space-y-2 text-center">
        <CheckCircle2 className="h-12 w-12 text-forest dark:text-primary" aria-hidden="true" />
        <h1 className="font-display text-2xl font-extrabold text-foreground">
          Order Placed Successfully
        </h1>
        <p className="text-sm text-muted-foreground">
          Thank you for shopping with DIANO. Save your Order ID to track delivery progress.
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          <Badge data-testid="confirmation-order-number" className="bg-forest font-mono text-white">
            {snapshot.orderNumber}
          </Badge>
          <Badge variant="secondary">{snapshot.paymentMethod}</Badge>
          <Badge variant="outline">{snapshot.paymentStatus}</Badge>
        </div>
      </div>

      {/* Items */}
      <div className="space-y-3 border-t border-border pt-5">
        <h2 className="font-display text-sm font-bold tracking-wide text-muted-foreground uppercase">
          Order Items
        </h2>
        <ul className="divide-y divide-border text-sm">
          {snapshot.items.map((item, idx) => (
            <li key={`${item.sku}-${idx}`} className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <p className="font-semibold text-foreground">{item.name}</p>
                <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>
              </div>
              <MoneyText amount={item.lineTotal} className="font-semibold text-foreground" />
            </li>
          ))}
        </ul>
      </div>

      {/* Server-calculated totals */}
      <dl className="space-y-2 border-t border-border pt-4 text-sm">
        <div className="flex justify-between text-muted-foreground">
          <dt>Subtotal</dt>
          <dd>
            <MoneyText amount={snapshot.totals.subtotal} />
          </dd>
        </div>
        <div className="flex justify-between text-muted-foreground">
          <dt>Delivery Charge</dt>
          <dd>
            <MoneyText amount={snapshot.totals.shippingCharge} />
          </dd>
        </div>
        {snapshot.totals.discount && snapshot.totals.discount !== '0.00' && snapshot.totals.discount !== '0' ? (
          <div className="flex justify-between text-forest dark:text-primary">
            <dt>Discount</dt>
            <dd>
              -<MoneyText amount={snapshot.totals.discount} />
            </dd>
          </div>
        ) : null}
        <div className="flex justify-between border-t border-border pt-2.5 text-base font-extrabold text-foreground">
          <dt>Total Payable</dt>
          <dd data-testid="confirmation-grand-total">
            <MoneyText amount={snapshot.totals.grandTotal} />
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap justify-center gap-3 border-t border-border pt-5">
        {isAuthenticated ? (
          <Link
            href={`/account/orders/${encodeURIComponent(snapshot.orderId)}`}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            <PackageSearch className="h-4 w-4" aria-hidden="true" />
            <span>View Order in Account</span>
          </Link>
        ) : (
          <Link
            href="/track-order"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            <PackageSearch className="h-4 w-4" aria-hidden="true" />
            <span>Track Your Order</span>
          </Link>
        )}
        <Link
          href="/"
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-border px-5 text-sm font-semibold text-foreground hover:bg-mint"
        >
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          <span>Continue Shopping</span>
        </Link>
      </div>
    </div>
  );
}
