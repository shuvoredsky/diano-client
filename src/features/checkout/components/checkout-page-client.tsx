'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { isApiClientError } from '@/lib/api/api-error';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { checkoutApi } from '../api/checkout-api';
import {
  IdempotencyKeyManager,
  isAllowedGatewayUrl,
  saveOrderConfirmationSnapshot,
} from '../lib/checkout-helpers';
import {
  useCheckoutSession,
  type CheckoutFormValues,
  type SavedCheckoutAddress,
} from '../hooks/use-checkout-session';
import type { PaymentMethodProvider } from '../types/checkout.types';
import { CheckoutDeliveryForm } from './checkout-delivery-form';
import { CheckoutItemsCard } from './checkout-items-card';
import { CheckoutMethodCards } from './checkout-method-cards';
import { CheckoutSummaryCard } from './checkout-summary-card';

export function CheckoutPageClient() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    form,
    session,
    setSession,
    loadingSession,
    sessionError,
    expiredNotice,
    shippingMethods,
    savedAddresses,
    recomputing,
    couponError,
    couponBusy,
    orderError,
    setOrderError,
    reloadSession,
    handleExpiredSession,
    handleSaveDetails,
    handleSelectDelivery,
    handleSelectPayment,
    handleApplyCoupon,
    handleRemoveCoupon,
  } = useCheckoutSession();

  const [stockConflict, setStockConflict] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const submittingRef = useRef(false);
  const [idempMgr] = useState(() => new IdempotencyKeyManager());

  const { register, handleSubmit, setValue, setError, formState } = form;

  function applySavedAddress(addr: SavedCheckoutAddress) {
    setValue('name', addr.fullName);
    setValue('phone', addr.phone);
    setValue('address', addr.addressLine);
    setValue('district', addr.district);
    setValue('area', addr.area || addr.city);
  }

  async function onPlaceOrderValid(values: CheckoutFormValues) {
    if (!session) {
      submittingRef.current = false;
      return;
    }
    setPlacingOrder(true);
    setOrderError(null);
    setStockConflict(false);

    try {
      if (!session.customerInfo) {
        await checkoutApi.updateCustomerInfo(session.sessionId, {
          name: values.name,
          phone: values.phone,
          email: values.email || undefined,
          consentForRecovery: Boolean(values.consentForRecovery),
        });
      }
      if (!session.shippingAddress) {
        await checkoutApi.updateShippingInfo(session.sessionId, {
          address: values.address,
          district: values.district,
          area: values.area,
        });
      }
      if (!session.deliveryMethod && shippingMethods[0]) {
        const withDelivery = await checkoutApi.updateDeliveryMethod(
          session.sessionId,
          shippingMethods[0].code
        );
        setSession(withDelivery);
      }

      const provider: PaymentMethodProvider = session.paymentMethod.selected ?? 'COD';
      const fingerprint = `${session.sessionId}:${provider}:${session.totals.grandTotal}`;
      const idempotencyKey = idempMgr.getOrCreate(fingerprint);

      const placed = await checkoutApi.placeOrder(
        {
          checkoutSessionId: session.sessionId,
          customerNotes: values.customerNotes || undefined,
        },
        idempotencyKey
      );

      idempMgr.rotate();
      void queryClient.invalidateQueries({ queryKey: ['cart'] });

      saveOrderConfirmationSnapshot({
        orderId: placed.id,
        orderNumber: placed.orderNumber,
        paymentMethod: placed.paymentMethod ?? provider,
        paymentStatus: placed.paymentStatus ?? 'PENDING',
        orderStatus: placed.status ?? 'PENDING',
        totals: {
          subtotal: placed.subtotal ?? session.totals.subtotal,
          shippingCharge: placed.shippingFee ?? session.totals.shippingCharge,
          discount: placed.discountAmount ?? session.totals.discount,
          tax: session.totals.tax,
          grandTotal: placed.grandTotal ?? placed.totalAmount ?? session.totals.grandTotal,
        },
        items: (placed.items ?? session.items).map((i) => ({
          name: i.name,
          sku: i.sku,
          quantity: i.quantity,
          lineTotal: i.lineTotal,
        })),
      });

      if (provider === 'SSLCOMMERZ') {
        const payment = await checkoutApi.initiatePayment(placed.id);
        if (!isAllowedGatewayUrl(payment.gatewayUrl)) {
          setOrderError('Payment gateway URL failed security verification. Please try again.');
          submittingRef.current = false;
          setPlacingOrder(false);
          return;
        }
        window.location.assign(payment.gatewayUrl);
        return;
      }

      router.push('/order/confirmation');
    } catch (err) {
      submittingRef.current = false;
      setPlacingOrder(false);
      if (isApiClientError(err)) {
        if (err.statusCode === 410) {
          await handleExpiredSession(() => idempMgr.rotate());
          return;
        }
        if (err.statusCode === 409) {
          setStockConflict(true);
          setOrderError(err.message);
          idempMgr.rotate();
          return;
        }
        if (err.statusCode === 422 && err.errors) {
          for (const fe of err.errors) {
            if (
              fe.field === 'customerNotes' ||
              fe.field === 'name' ||
              fe.field === 'phone' ||
              fe.field === 'address'
            ) {
              setError(fe.field, { message: fe.message });
            }
          }
          setOrderError(err.message);
          idempMgr.rotate();
          return;
        }
        setOrderError(err.message);
      } else {
        setOrderError(
          'Network error while placing your order. Click Confirm Order again to retry safely.'
        );
      }
    }
  }

  if (loadingSession) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-72 w-full rounded-2xl lg:col-span-4" />
      </div>
    );
  }

  if (sessionError || !session) {
    return (
      <ErrorState
        title="Checkout unavailable"
        message={sessionError ?? 'Unable to load checkout session.'}
        onRetry={() => void reloadSession()}
      />
    );
  }

  return (
    <div className="space-y-6" data-testid="checkout-page">
      <div className="text-center">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
          Complete Your Order
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Fill in your delivery information below to confirm your order.
        </p>
      </div>

      {expiredNotice ? (
        <div
          role="status"
          className="rounded-xl border border-primary/30 bg-mint/60 px-4 py-3 text-sm text-mint-foreground"
        >
          Your previous checkout session expired. A fresh session has been created and your form
          entries were preserved.
        </div>
      ) : null}

      {orderError ? (
        <div
          role="alert"
          data-testid="checkout-error-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive bg-card px-4 py-3 text-sm font-medium text-destructive"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{orderError}</span>
          </span>
          {stockConflict ? (
            <Link
              href="/cart"
              className="rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-white"
            >
              Review Cart
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-5 lg:col-span-8">
          <CheckoutItemsCard items={session.items} />
          <CheckoutDeliveryForm
            register={register}
            errors={formState.errors}
            savedAddresses={savedAddresses}
            recomputing={recomputing}
            onSelectSavedAddress={applySavedAddress}
            onSubmit={(e) =>
              void handleSubmit((vals) => handleSaveDetails(vals, () => idempMgr.rotate()))(e)
            }
          />
          <CheckoutMethodCards
            session={session}
            shippingMethods={shippingMethods}
            onSelectDelivery={(code) => void handleSelectDelivery(code, () => idempMgr.rotate())}
            onSelectPayment={(provider) =>
              void handleSelectPayment(provider, () => idempMgr.rotate())
            }
          />
        </div>

        <div className="lg:col-span-4">
          <CheckoutSummaryCard
            session={session}
            recomputing={recomputing}
            couponError={couponError}
            couponBusy={couponBusy}
            onApplyCoupon={handleApplyCoupon}
            onRemoveCoupon={handleRemoveCoupon}
            canPlaceOrder={session.items.length > 0}
            placingOrder={placingOrder}
            onPlaceOrder={() => {
              if (submittingRef.current) return;
              submittingRef.current = true;
              void handleSubmit(onPlaceOrderValid, () => {
                submittingRef.current = false;
              })();
            }}
          />
        </div>
      </div>
    </div>
  );
}
