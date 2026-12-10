'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, MapPin, User } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/browser-client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { isApiClientError } from '@/lib/api/api-error';
import { useAuth } from '@/features/auth/components/auth-provider';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { checkoutApi } from '../api/checkout-api';
import {
  IdempotencyKeyManager,
  isAllowedGatewayUrl,
  saveOrderConfirmationSnapshot,
} from '../lib/checkout-helpers';
import {
  checkoutCustomerSchema,
  checkoutShippingSchema,
} from '../schemas/checkout.schemas';
import type {
  CheckoutSessionSummaryDto,
  PaymentMethodProvider,
  ShippingMethodOption,
} from '../types/checkout.types';
import { CheckoutItemsCard } from './checkout-items-card';
import { CheckoutMethodCards } from './checkout-method-cards';
import { CheckoutSummaryCard } from './checkout-summary-card';

const checkoutFormSchema = checkoutCustomerSchema.merge(checkoutShippingSchema).extend({
  customerNotes: z.string().trim().max(500, 'Notes cannot exceed 500 characters').optional(),
});

type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

interface SavedAddress {
  id: string;
  fullName: string;
  phone: string;
  addressLine: string;
  district: string;
  city: string;
  area?: string | null;
  isDefault: boolean;
}

export function CheckoutPageClient() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();

  const [session, setSession] = useState<CheckoutSessionSummaryDto | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [expiredNotice, setExpiredNotice] = useState(false);

  const [shippingMethods, setShippingMethods] = useState<ShippingMethodOption[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [recomputing, setRecomputing] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [stockConflict, setStockConflict] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);

  const submittingRef = useRef(false);
  const [idempMgr] = useState(() => new IdempotencyKeyManager());

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    getValues,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      consentForRecovery: false,
      address: '',
      district: 'Dhaka',
      area: '',
      customerNotes: '',
    },
  });

  const reloadSession = useCallback(async () => {
    setLoadingSession(true);
    setSessionError(null);
    try {
      const created = await checkoutApi.createSession();
      if (!created.items || created.items.length === 0) {
        router.replace('/cart');
        return;
      }
      setSession(created);
      const methods = await checkoutApi
        .getShippingMethods({ district: getValues('district') || 'Dhaka', subtotal: created.totals.subtotal })
        .catch(() => []);
      setShippingMethods(methods);
    } catch (err) {
      if (isApiClientError(err) && err.statusCode === 400) {
        router.replace('/cart');
        return;
      }
      setSessionError(isApiClientError(err) ? err.message : 'Unable to start checkout session.');
    } finally {
      setLoadingSession(false);
    }
  }, [router, getValues]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const created = await checkoutApi.createSession();
        if (!active) return;
        if (!created.items || created.items.length === 0) {
          router.replace('/cart');
          return;
        }
        setSession(created);
        const methods = await checkoutApi
          .getShippingMethods({ district: getValues('district') || 'Dhaka', subtotal: created.totals.subtotal })
          .catch(() => []);
        if (!active) return;
        setShippingMethods(methods);
      } catch (err) {
        if (!active) return;
        if (isApiClientError(err) && err.statusCode === 400) {
          router.replace('/cart');
          return;
        }
        setSessionError(isApiClientError(err) ? err.message : 'Unable to start checkout session.');
      } finally {
        if (active) setLoadingSession(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router, getValues]);

  // Prefill logged-in customer info & saved addresses
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    if (user.name && !getValues('name')) setValue('name', user.name);
    if (user.email && !getValues('email')) setValue('email', user.email);
    if (user.phone && !getValues('phone')) setValue('phone', user.phone);

    void api
      .get<SavedAddress[]>(API_ENDPOINTS.ACCOUNT.ADDRESSES)
      .then((res) => {
        const list = res.data ?? [];
        setSavedAddresses(list);
        const def = list.find((a) => a.isDefault) ?? list[0];
        if (def && !getValues('address')) {
          setValue('name', def.fullName);
          setValue('phone', def.phone);
          setValue('address', def.addressLine);
          setValue('district', def.district);
          setValue('area', def.area || def.city);
        }
      })
      .catch(() => {});
  }, [isAuthenticated, user, setValue, getValues]);

  async function handleExpiredSession() {
    setExpiredNotice(true);
    idempMgr.rotate();
    await reloadSession();
  }

  async function handleSaveDetails(values: CheckoutFormValues) {
    if (!session) return;
    setRecomputing(true);
    setOrderError(null);
    try {
      await checkoutApi.updateCustomerInfo(session.sessionId, {
        name: values.name,
        phone: values.phone,
        email: values.email || undefined,
        consentForRecovery: Boolean(values.consentForRecovery),
      });
      const updated = await checkoutApi.updateShippingInfo(session.sessionId, {
        address: values.address,
        district: values.district,
        area: values.area,
      });
      setSession(updated);
      const methods = await checkoutApi.getShippingMethods({
        district: values.district,
        subtotal: updated.totals.subtotal,
      });
      setShippingMethods(methods);

      // Explicit consent-gated event ONLY on explicit step submit (never keystroke/blur)
      if (values.consentForRecovery) {
        void checkoutApi
          .recordEvent(session.sessionId, 'CHECKOUT_STEP_COMPLETED', { step: 'shipping_info' })
          .catch(() => {});
      }
    } catch (err) {
      if (isApiClientError(err) && err.statusCode === 410) {
        await handleExpiredSession();
        return;
      }
      setOrderError(isApiClientError(err) ? err.message : 'Unable to save shipping details.');
    } finally {
      setRecomputing(false);
    }
  }

  async function handleSelectDelivery(code: string) {
    if (!session) return;
    setRecomputing(true);
    setOrderError(null);
    try {
      const updated = await checkoutApi.updateDeliveryMethod(session.sessionId, code);
      setSession(updated);
    } catch (err) {
      if (isApiClientError(err) && err.statusCode === 410) {
        await handleExpiredSession();
        return;
      }
      setOrderError(isApiClientError(err) ? err.message : 'Unable to select delivery method.');
    } finally {
      setRecomputing(false);
    }
  }

  async function handleSelectPayment(provider: PaymentMethodProvider) {
    if (!session) return;
    setRecomputing(true);
    setOrderError(null);
    try {
      const updated = await checkoutApi.updatePaymentMethod(session.sessionId, provider);
      setSession(updated);
    } catch (err) {
      if (isApiClientError(err) && err.statusCode === 410) {
        await handleExpiredSession();
        return;
      }
      setOrderError(isApiClientError(err) ? err.message : 'Unable to update payment method.');
    } finally {
      setRecomputing(false);
    }
  }

  async function handleApplyCoupon(code: string) {
    if (!session) return;
    setCouponBusy(true);
    setCouponError(null);
    try {
      const res = await checkoutApi.applyCoupon(session.sessionId, code);
      if (res.session) {
        setSession(res.session);
      } else {
        const refreshed = await checkoutApi.getSession(session.sessionId);
        setSession(refreshed);
      }
    } catch (err) {
      setCouponError(isApiClientError(err) ? err.message : 'Invalid or expired coupon code.');
    } finally {
      setCouponBusy(false);
    }
  }

  async function handleRemoveCoupon() {
    if (!session) return;
    setCouponBusy(true);
    setCouponError(null);
    try {
      const res = await checkoutApi.removeCoupon(session.sessionId);
      if (res.session) {
        setSession(res.session);
      } else {
        const refreshed = await checkoutApi.getSession(session.sessionId);
        setSession(refreshed);
      }
    } catch {
      setCouponError('Unable to remove coupon.');
    } finally {
      setCouponBusy(false);
    }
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
      // Ensure latest customer & shipping info are saved on session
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

      // Keep submittingRef locked while transitioning to /order/confirmation
      router.push('/order/confirmation');
    } catch (err) {
      submittingRef.current = false;
      setPlacingOrder(false);
      if (isApiClientError(err)) {
        if (err.statusCode === 410) {
          await handleExpiredSession();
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
            if (fe.field === 'customerNotes' || fe.field === 'name' || fe.field === 'phone' || fe.field === 'address') {
              setError(fe.field, { message: fe.message });
            }
          }
          setOrderError(err.message);
          idempMgr.rotate();
          return;
        }
        setOrderError(err.message);
      } else {
        // Network/timeout failure: intentionally keep SAME Idempotency-Key for safe retry!
        setOrderError('Network error while placing your order. Click Confirm Order again to retry safely.');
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
        <div role="status" className="rounded-xl border border-primary/30 bg-mint/60 px-4 py-3 text-sm text-mint-foreground">
          Your previous checkout session expired. A fresh session has been created and your form entries were preserved.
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

          {/* Delivery & Customer Info Card */}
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
                    onClick={() => {
                      setValue('name', addr.fullName);
                      setValue('phone', addr.phone);
                      setValue('address', addr.addressLine);
                      setValue('district', addr.district);
                      setValue('area', addr.area || addr.city);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium hover:border-primary hover:bg-mint/60"
                  >
                    <MapPin className="h-3.5 w-3.5 text-forest dark:text-primary" aria-hidden="true" />
                    <span>{addr.district}: {addr.addressLine.slice(0, 28)}</span>
                  </button>
                ))}
              </div>
            ) : null}

            <form
              onSubmit={(e) => void handleSubmit(handleSaveDetails)(e)}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
              noValidate
            >
              <div className="space-y-1">
                <label htmlFor="chk-name" className="text-xs font-semibold text-foreground">
                  Full Name *
                </label>
                <input
                  id="chk-name"
                  {...register('name')}
                  placeholder="Enter your full name"
                  className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm focus:border-primary focus:outline-none"
                />
                {errors.name ? <p className="text-xs text-destructive">{errors.name.message}</p> : null}
              </div>

              <div className="space-y-1">
                <label htmlFor="chk-phone" className="text-xs font-semibold text-foreground">
                  Mobile Number (BD) *
                </label>
                <input
                  id="chk-phone"
                  type="tel"
                  {...register('phone')}
                  placeholder="01XXXXXXXXX"
                  className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm focus:border-primary focus:outline-none"
                />
                {errors.phone ? <p className="text-xs text-destructive">{errors.phone.message}</p> : null}
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="chk-email" className="text-xs font-semibold text-foreground">
                  Email (optional, for order updates)
                </label>
                <input
                  id="chk-email"
                  type="email"
                  {...register('email')}
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm focus:border-primary focus:outline-none"
                />
                {errors.email ? <p className="text-xs text-destructive">{errors.email.message}</p> : null}
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="chk-address" className="text-xs font-semibold text-foreground">
                  Full Street Address *
                </label>
                <textarea
                  id="chk-address"
                  rows={2}
                  {...register('address')}
                  placeholder="House, Road, Block, Apartment"
                  className="w-full rounded-xl border border-input bg-background p-3 text-sm focus:border-primary focus:outline-none"
                />
                {errors.address ? <p className="text-xs text-destructive">{errors.address.message}</p> : null}
              </div>

              <div className="space-y-1">
                <label htmlFor="chk-district" className="text-xs font-semibold text-foreground">
                  District *
                </label>
                <input
                  id="chk-district"
                  {...register('district')}
                  placeholder="e.g. Dhaka, Chattogram"
                  className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm focus:border-primary focus:outline-none"
                />
                {errors.district ? <p className="text-xs text-destructive">{errors.district.message}</p> : null}
              </div>

              <div className="space-y-1">
                <label htmlFor="chk-area" className="text-xs font-semibold text-foreground">
                  Area / Thana *
                </label>
                <input
                  id="chk-area"
                  {...register('area')}
                  placeholder="e.g. Banani, Dhanmondi"
                  className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm focus:border-primary focus:outline-none"
                />
                {errors.area ? <p className="text-xs text-destructive">{errors.area.message}</p> : null}
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="chk-notes" className="text-xs font-semibold text-foreground">
                  Order Notes (optional)
                </label>
                <textarea
                  id="chk-notes"
                  rows={2}
                  {...register('customerNotes')}
                  placeholder="Any delivery instructions"
                  className="w-full rounded-xl border border-input bg-background p-3 text-sm focus:border-primary focus:outline-none"
                />
                {errors.customerNotes ? (
                  <p className="text-xs text-destructive">{errors.customerNotes.message}</p>
                ) : null}
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground sm:col-span-2">
                <input type="checkbox" {...register('consentForRecovery')} className="h-4 w-4 rounded accent-primary" />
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

          <CheckoutMethodCards
            session={session}
            shippingMethods={shippingMethods}
            onSelectDelivery={(code) => void handleSelectDelivery(code)}
            onSelectPayment={(provider) => void handleSelectPayment(provider)}
          />
        </div>

        {/* Sticky Order Summary */}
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
