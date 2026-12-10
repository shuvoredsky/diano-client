'use client';

import { useQuery } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { accountApi } from '@/features/account/api/account-api';
import { DateText } from '@/components/shared/date-text';
import { EmptyState } from '@/components/shared/empty-state';
import { MoneyText } from '@/components/shared/money-text';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

export default function AccountReturnsPage() {
  const returnsQuery = useQuery({
    queryKey: ['account', 'returns'],
    queryFn: accountApi.getMyReturns,
  });

  if (returnsQuery.isLoading) {
    return <Skeleton className="h-40 w-full rounded-2xl" />;
  }

  const items = returnsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
        Returns &amp; Refunds
      </h1>

      {items.length === 0 ? (
        <EmptyState
          icon={<RotateCcw className="h-6 w-6" aria-hidden="true" />}
          title="No return requests"
          description="Return requests for delivered orders will appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((ret) => (
            <article
              key={ret.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5"
            >
              <div className="space-y-1">
                <p className="font-mono text-sm font-bold text-foreground">
                  {ret.orderNumber || ret.orderId}
                </p>
                <p className="text-xs text-muted-foreground">
                  {ret.reason} · <DateText date={ret.createdAt} />
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="secondary">{ret.status}</Badge>
                {ret.refundAmount ? (
                  <MoneyText amount={ret.refundAmount} className="text-sm font-bold" />
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

