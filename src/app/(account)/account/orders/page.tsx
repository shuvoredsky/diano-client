'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { accountApi } from '@/features/account/api/account-api';
import { useOrderRealtime } from '@/features/account/hooks/use-order-realtime';
import { DateText } from '@/components/shared/date-text';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { MoneyText } from '@/components/shared/money-text';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

export default function AccountOrdersPage() {
  useOrderRealtime(true);
  const [page, setPage] = useState(1);

  const ordersQuery = useQuery({
    queryKey: ['account', 'orders', page],
    queryFn: () => accountApi.getOrders(page, 10),
  });

  if (ordersQuery.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-2xl" />
      </div>
    );
  }

  if (ordersQuery.isError) {
    return (
      <ErrorState
        title="Could not load orders"
        message="Please try again in a moment."
        onRetry={() => void ordersQuery.refetch()}
      />
    );
  }

  const orders = ordersQuery.data?.data ?? [];
  const totalPages = ordersQuery.data?.meta?.pagination?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
          My Orders
        </h1>
        <Link
          href="/track-order"
          className="text-xs font-semibold text-forest hover:underline dark:text-primary"
        >
          Track by order number →
        </Link>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" aria-hidden="true" />}
          title="No orders yet"
          description="Your placed orders and live delivery updates will appear here."
          action={
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-xl bg-forest px-5 text-sm font-semibold text-white hover:bg-forest/90"
            >
              Start shopping
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/account/orders/${encodeURIComponent(order.id)}`}
              data-testid={`order-row-${order.orderNumber}`}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-forest"
            >
              <div className="space-y-1">
                <p className="font-mono text-sm font-bold text-foreground">{order.orderNumber}</p>
                <p className="text-xs text-muted-foreground">
                  Placed on <DateText date={order.createdAt} /> · {order.paymentMethod}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="secondary">{order.status}</Badge>
                <MoneyText amount={order.totalAmount} className="text-sm font-bold" />
              </div>
            </Link>
          ))}

          {totalPages > 1 ? (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
