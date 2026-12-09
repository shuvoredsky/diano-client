'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download } from 'lucide-react';
import { toast } from 'sonner';
import { isApiClientError } from '@/lib/api/api-error';
import { accountApi } from '@/features/account/api/account-api';
import { useOrderRealtime } from '@/features/account/hooks/use-order-realtime';
import type { CustomerOrderDetail } from '@/features/account/types/account.types';
import { DateText } from '@/components/shared/date-text';
import { ErrorState } from '@/components/shared/error-state';
import { MoneyText } from '@/components/shared/money-text';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

export default function AccountOrderDetailPage() {
  useOrderRealtime(true);
  const params = useParams<{ id: string }>();
  const orderId = params?.id ?? '';
  const queryClient = useQueryClient();

  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [returnReasonId, setReturnReasonId] = useState('');
  const [returnNote, setReturnNote] = useState('');

  const orderQuery = useQuery({
    queryKey: ['account', 'order', orderId],
    enabled: Boolean(orderId),
    queryFn: () => accountApi.getOrderById(orderId),
  });

  const reasonsQuery = useQuery({
    queryKey: ['account', 'return-reasons'],
    enabled: orderQuery.data?.status === 'DELIVERED',
    queryFn: accountApi.getReturnReasons,
  });

  const cancelMutation = useMutation({
    mutationFn: () => accountApi.cancelOrder(orderId, cancelReason.trim() || undefined),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['account', 'order', orderId] });
      const prev = queryClient.getQueryData<CustomerOrderDetail>(['account', 'order', orderId]);
      if (prev) {
        queryClient.setQueryData<CustomerOrderDetail>(['account', 'order', orderId], {
          ...prev,
          status: 'CANCELLED',
        });
      }
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['account', 'order', orderId], ctx.prev);
      }
      toast.error(isApiClientError(err) ? err.message : 'Unable to cancel order');
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['account', 'order', orderId], updated);
      void queryClient.invalidateQueries({ queryKey: ['account', 'orders'] });
      setConfirmCancel(false);
      toast.success('Order cancelled');
    },
  });

  const returnMutation = useMutation({
    mutationFn: () =>
      accountApi.createReturn(orderId, {
        reasonId: returnReasonId,
        note: returnNote.trim() || undefined,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['account', 'returns'] });
      setReturnReasonId('');
      setReturnNote('');
      toast.success('Return request submitted');
    },
    onError: (err) => {
      toast.error(isApiClientError(err) ? err.message : 'Unable to submit return request');
    },
  });

  if (orderQuery.isLoading) {
    return <Skeleton className="h-64 w-full rounded-2xl" />;
  }

  if (orderQuery.isError || !orderQuery.data) {
    return (
      <ErrorState
        title="Order not found"
        message="We could not load this order."
        onRetry={() => void orderQuery.refetch()}
      />
    );
  }

  const order = orderQuery.data;
  const canCancel = order.status === 'PENDING' && order.paymentMethod === 'COD';
  const canReturn = order.status === 'DELIVERED';

  return (
    <div className="space-y-6" data-testid="order-detail-page">
      <Link
        href="/account/orders"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline dark:text-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to orders</span>
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6">
        <div className="space-y-1">
          <h1 className="font-mono text-xl font-extrabold text-foreground">{order.orderNumber}</h1>
          <p className="text-xs text-muted-foreground">
            Placed <DateText date={order.createdAt} /> · {order.paymentMethod} · Payment:{' '}
            {order.paymentStatus}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge data-testid="order-detail-status" className="bg-forest text-white">
            {order.status}
          </Badge>
          <button
            type="button"
            onClick={() =>
              void accountApi
                .downloadOrderInvoice(order.id, order.orderNumber)
                .catch(() => toast.error('Invoice not available'))
            }
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-mint"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Invoice PDF</span>
          </button>
        </div>
      </div>

      {/* Items & Totals */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <h2 className="font-display text-base font-bold text-foreground">Items</h2>
        <ul className="divide-y divide-border">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <div>
                <p className="font-semibold text-foreground">{item.productName}</p>
                <p className="text-xs text-muted-foreground">
                  {item.variantName ? `${item.variantName} · ` : ''}Qty: {item.quantity}
                </p>
              </div>
              <MoneyText amount={item.totalPrice} className="font-semibold" />
            </li>
          ))}
        </ul>

        <dl className="space-y-1.5 border-t border-border pt-4 text-sm">
          <div className="flex justify-between text-muted-foreground">
            <dt>Subtotal</dt>
            <dd>
              <MoneyText amount={order.subtotal} />
            </dd>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <dt>Shipping</dt>
            <dd>
              <MoneyText amount={order.shippingFee} />
            </dd>
          </div>
          <div className="flex justify-between font-bold text-foreground">
            <dt>Total</dt>
            <dd>
              <MoneyText amount={order.totalAmount} />
            </dd>
          </div>
        </dl>
      </section>

      {/* Cancel Order (PENDING COD only per backend contract) */}
      {canCancel ? (
        <section className="space-y-3 rounded-2xl border border-destructive/30 bg-card p-6">
          <h2 className="font-display text-base font-bold text-foreground">Cancel Order</h2>
          {!confirmCancel ? (
            <button
              type="button"
              data-testid="cancel-order-trigger"
              onClick={() => setConfirmCancel(true)}
              className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-destructive px-4 text-sm font-semibold text-white"
            >
              Cancel this COD order
            </button>
          ) : (
            <div className="space-y-3">
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Optional reason for cancellation"
                className="h-10 w-full max-w-md rounded-xl border border-input bg-background px-3 text-sm"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={cancelMutation.isPending}
                  data-testid="cancel-order-confirm"
                  onClick={() => cancelMutation.mutate()}
                  className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-destructive px-4 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {cancelMutation.isPending ? 'Cancelling...' : 'Confirm cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmCancel(false)}
                  className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-border px-4 text-sm font-semibold"
                >
                  Keep order
                </button>
              </div>
            </div>
          )}
        </section>
      ) : null}

      {/* Return Request (DELIVERED orders) */}
      {canReturn ? (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-6">
          <h2 className="font-display text-base font-bold text-foreground">Request a Return</h2>
          <div className="grid max-w-md gap-3">
            <select
              value={returnReasonId}
              onChange={(e) => setReturnReasonId(e.target.value)}
              aria-label="Return reason"
              className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="">Select a reason</option>
              {(reasonsQuery.data ?? []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
            <textarea
              value={returnNote}
              onChange={(e) => setReturnNote(e.target.value)}
              placeholder="Additional details (optional)"
              rows={3}
              className="rounded-xl border border-input bg-background p-3 text-sm"
            />
            <button
              type="button"
              disabled={!returnReasonId || returnMutation.isPending}
              onClick={() => returnMutation.mutate()}
              className="inline-flex h-10 w-fit cursor-pointer items-center rounded-xl bg-forest px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              Submit return request
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
