'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api/browser-client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { isApiClientError } from '@/lib/api/api-error';
import { useAuth } from '@/features/auth/components/auth-provider';
import { checkoutApi } from '../api/checkout-api';
import { checkoutCustomerSchema, checkoutShippingSchema } from '../schemas/checkout.schemas';
import type {
  CheckoutSessionSummaryDto,
  PaymentMethodProvider,
  ShippingMethodOption,
} from '../types/checkout.types';

export const checkoutFormSchema = checkoutCustomerSchema.merge(checkoutShippingSchema).extend({
  customerNotes: z.string().trim().max(500, 'Notes cannot exceed 500 characters').optional(),
});

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

export interface SavedCheckoutAddress {
  id: string;
  fullName: string;
  phone: string;
  addressLine: string;
  district: string;
  city: string;
  area?: string | null;
  isDefault: boolean;
}

export function useCheckoutSession() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();

  const [session, setSession] = useState<CheckoutSessionSummaryDto | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [expiredNotice, setExpiredNotice] = useState(false);
  const [shippingMethods, setShippingMethods] = useState<ShippingMethodOption[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<SavedCheckoutAddress[]>([]);
  const [recomputing, setRecomputing] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  const form = useForm<CheckoutFormValues>({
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

  const { setValue, getValues } = form;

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
        .getShippingMethods({
          district: getValues('district') || 'Dhaka',
          subtotal: created.totals.subtotal,
        })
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
          .getShippingMethods({
            district: getValues('district') || 'Dhaka',
            subtotal: created.totals.subtotal,
          })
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

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    if (user.name && !getValues('name')) setValue('name', user.name);
    if (user.email && !getValues('email')) setValue('email', user.email);
    if (user.phone && !getValues('phone')) setValue('phone', user.phone);

    void api
      .get<SavedCheckoutAddress[]>(API_ENDPOINTS.ACCOUNT.ADDRESSES)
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

  async function handleExpiredSession(onRotateKey?: () => void) {
    setExpiredNotice(true);
    onRotateKey?.();
    await reloadSession();
  }

  async function handleSaveDetails(values: CheckoutFormValues, onRotateKey?: () => void) {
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

      // Explicit consent-gated event ONLY on explicit Continue submit (never keystroke/blur)
      if (values.consentForRecovery) {
        void checkoutApi
          .recordEvent(session.sessionId, 'CHECKOUT_STEP_COMPLETED', { step: 'shipping_info' })
          .catch(() => {});
      }
    } catch (err) {
      if (isApiClientError(err) && err.statusCode === 410) {
        await handleExpiredSession(onRotateKey);
        return;
      }
      setOrderError(isApiClientError(err) ? err.message : 'Unable to save shipping details.');
    } finally {
      setRecomputing(false);
    }
  }

  async function handleSelectDelivery(code: string, onRotateKey?: () => void) {
    if (!session) return;
    setRecomputing(true);
    setOrderError(null);
    try {
      setSession(await checkoutApi.updateDeliveryMethod(session.sessionId, code));
    } catch (err) {
      if (isApiClientError(err) && err.statusCode === 410) {
        await handleExpiredSession(onRotateKey);
        return;
      }
      setOrderError(isApiClientError(err) ? err.message : 'Unable to select delivery method.');
    } finally {
      setRecomputing(false);
    }
  }

  async function handleSelectPayment(provider: PaymentMethodProvider, onRotateKey?: () => void) {
    if (!session) return;
    setRecomputing(true);
    setOrderError(null);
    try {
      setSession(await checkoutApi.updatePaymentMethod(session.sessionId, provider));
    } catch (err) {
      if (isApiClientError(err) && err.statusCode === 410) {
        await handleExpiredSession(onRotateKey);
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
      setSession(res.session ?? (await checkoutApi.getSession(session.sessionId)));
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
      setSession(res.session ?? (await checkoutApi.getSession(session.sessionId)));
    } catch {
      setCouponError('Unable to remove coupon.');
    } finally {
      setCouponBusy(false);
    }
  }

  return {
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
  };
}
