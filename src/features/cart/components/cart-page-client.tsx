'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react';
import { useStorefrontAuth } from '@/lib/auth/storefront-auth';
import { buildCloudinaryUrl, IMAGE_BLUR_PLACEHOLDER } from '@/lib/media/cloudinary';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { MoneyText } from '@/components/shared/money-text';
import { QuantityStepper } from '@/components/shared/quantity-stepper';
import { Skeleton } from '@/components/ui/skeleton';
import { cartApi } from '../api/cart-api';
import {
  useCartQuery,
  useClearCartMutation,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
  useValidateCartMutation,
} from '../hooks/use-cart';
import type { CartValidationIssue } from '../types/cart.types';

const BLOCKING_ISSUES = new Set(['OUT_OF_STOCK', 'INSUFFICIENT_STOCK', 'UNAVAILABLE']);

export function CartPageClient() {
  const router = useRouter();
  const { setCartCount } = useStorefrontAuth();
  const cartQuery = useCartQuery(true);
  const updateMutation = useUpdateCartItemMutation();
  const removeMutation = useRemoveCartItemMutation();
  const clearMutation = useClearCartMutation();
  const validateMutation = useValidateCartMutation();

  const [issues, setIssues] = useState<CartValidationIssue[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);

  const cart = cartQuery.data;

  useEffect(() => {
    if (!cart) return;
    setCartCount(cart.totals.totalItems);
  }, [cart, setCartCount]);

  const cartTotalItems = cart?.totals.totalItems ?? 0;
  const cartDistinctItems = cart?.totals.distinctItems ?? 0;

  useEffect(() => {
    if (cartTotalItems === 0) return;
    let active = true;
    void cartApi
      .validateCart()
      .then((res) => {
        if (active) setIssues(res.issues ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cartTotalItems, cartDistinctItems]);

  const blockingIssues = issues.filter((i) => BLOCKING_ISSUES.has(i.issue));
  const hasBlockingIssues = blockingIssues.length > 0;

  async function handleProceedCheckout() {
    try {
      const result = await validateMutation.mutateAsync();
      setIssues(result.issues ?? []);
      const stillBlocking = (result.issues ?? []).some((i) => BLOCKING_ISSUES.has(i.issue));
      if (stillBlocking) return;
      router.push('/checkout');
    } catch {
      // Allow checkout page to re-validate if transient validation error
      router.push('/checkout');
    }
  }

  if (cartQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-28 w-full rounded-2xl" />
          </div>
          <Skeleton className="h-60 w-full rounded-2xl lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (cartQuery.isError) {
    return (
      <ErrorState
        title="Unable to load your cart"
        message="Please check your connection and try again."
        onRetry={() => void cartQuery.refetch()}
      />
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingBag className="h-7 w-7" aria-hidden="true" />}
        title="Your shopping cart is empty"
        description="Looks like you have not added any items yet. Explore our latest collections."
        action={
          <Link
            href="/"
            className="inline-flex h-11 items-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Continue shopping
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0" data-testid="cart-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
            Shopping Cart ({cart.totals.totalItems})
          </h1>
          <p className="text-sm text-muted-foreground">
            Review your items before proceeding to secure checkout.
          </p>
        </div>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            data-testid="cart-clear-trigger"
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear cart</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={clearMutation.isPending}
              data-testid="cart-clear-confirm"
              onClick={() => {
                clearMutation.mutate(undefined, {
                  onSuccess: () => {
                    setConfirmClear(false);
                    setIssues([]);
                    setCartCount(0);
                  },
                });
              }}
              className="inline-flex h-9 cursor-pointer items-center rounded-lg bg-destructive px-3 text-xs font-semibold text-white"
            >
              Confirm clear
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-border px-3 text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {issues.length > 0 ? (
        <div
          role="alert"
          data-testid="cart-validation-banner"
          className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">
              {hasBlockingIssues
                ? 'Some items in your cart need attention before checkout:'
                : 'Cart price update notice:'}
            </p>
            <ul className="list-disc pl-4 text-xs">
              {issues.map((issue, idx) => (
                <li key={`${issue.variantId}-${idx}`}>{issue.message}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Cart Lines */}
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card lg:col-span-8">
          {cart.items.map((item) => {
            const imgSrc = item.thumbnailUrl
              ? buildCloudinaryUrl(item.thumbnailUrl, { width: 200 })
              : null;
            const lineIssues = issues.filter((i) => i.variantId === item.variantId);
            return (
              <li
                key={item.variantId}
                data-testid={`cart-line-${item.variantId}`}
                className="flex gap-4 p-4 sm:p-5"
              >
                <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-mint/40">
                  {imgSrc ? (
                    <Image
                      src={imgSrc}
                      alt={item.name}
                      fill
                      sizes="80px"
                      placeholder="blur"
                      blurDataURL={IMAGE_BLUR_PLACEHOLDER}
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] text-muted-foreground">
                      No image
                    </div>
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">{item.name}</p>
                      <p className="text-xs text-muted-foreground">SKU: {item.sku}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeMutation.mutate(item.variantId)}
                      aria-label={`Remove ${item.name}`}
                      data-testid={`cart-remove-${item.variantId}`}
                      className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {lineIssues.map((iss, idx) => (
                    <p key={idx} className="text-xs font-medium text-destructive">
                      {iss.message}
                    </p>
                  ))}

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-3">
                      <QuantityStepper
                        value={item.quantity}
                        min={1}
                        max={99}
                        onChange={(qty) =>
                          updateMutation.mutate({ variantId: item.variantId, quantity: qty })
                        }
                      />
                      <span className="text-xs text-muted-foreground">
                        Unit: <MoneyText amount={item.price} />
                      </span>
                    </div>
                    <MoneyText
                      amount={item.lineTotal}
                      className="text-base font-extrabold text-foreground"
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Server-Calculated Order Summary */}
        <aside className="space-y-4 rounded-2xl border border-border bg-card p-6 lg:sticky lg:top-24 lg:col-span-4">
          <h2 className="font-display text-lg font-bold text-foreground">Order Summary</h2>

          <dl className="space-y-2.5 border-y border-border py-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal ({cart.totals.totalItems} items)</dt>
              <dd data-testid="cart-subtotal" className="font-bold text-foreground">
                <MoneyText amount={cart.totals.subtotal} />
              </dd>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <dt>Shipping &amp; Coupons</dt>
              <dd>Calculated at checkout</dd>
            </div>
          </dl>

          <button
            type="button"
            disabled={hasBlockingIssues || validateMutation.isPending}
            onClick={() => void handleProceedCheckout()}
            data-testid="cart-checkout-cta"
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {validateMutation.isPending ? 'Validating cart...' : 'Proceed to Checkout'}
          </button>

          <div className="flex items-start gap-2 rounded-xl bg-mint/50 p-3 text-xs text-muted-foreground dark:bg-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest dark:text-primary" aria-hidden="true" />
            <span>Cash on Delivery (COD) &amp; SSLCOMMERZ online payments supported.</span>
          </div>
        </aside>
      </div>

      {/* Sticky mobile checkout CTA */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-background/95 px-4 py-3 shadow-lg backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-muted-foreground">Subtotal</p>
            <MoneyText amount={cart.totals.subtotal} className="text-base font-extrabold" />
          </div>
          <button
            type="button"
            disabled={hasBlockingIssues || validateMutation.isPending}
            onClick={() => void handleProceedCheckout()}
            className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-55"
          >
            Checkout
          </button>
        </div>
      </div>
    </div>
  );
}
