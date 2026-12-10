'use client';

import { useRef, useState } from 'react';
import { Check, Loader2, ShoppingBag } from 'lucide-react';
import { getAccessToken } from '@/lib/auth/token-store';
import { useStorefrontAuth } from '@/lib/auth/storefront-auth';
import { cn } from '@/lib/utils';

export const OPEN_MINI_CART_EVENT = 'diano:open-mini-cart';
export const CART_UPDATED_EVENT = 'diano:cart-updated';

export interface AddToCartButtonProps {
  variantId?: string | null;
  quantity?: number;
  inStock?: boolean;
  label?: string;
  size?: 'sm' | 'md';
  openDrawerOnSuccess?: boolean;
  className?: string;
  testId?: string;
}

export function AddToCartButton({
  variantId,
  quantity = 1,
  inStock = true,
  label = 'Add to cart',
  size = 'md',
  openDrawerOnSuccess = true,
  className,
  testId,
}: AddToCartButtonProps) {
  const { setCartCount } = useStorefrontAuth();
  const pendingRef = useRef(false);
  const [status, setStatus] = useState<'idle' | 'pending' | 'added' | 'error'>('idle');
  const [liveMessage, setLiveMessage] = useState('');

  const isDisabled = !inStock || !variantId || status === 'pending';

  async function handleAdd() {
    if (isDisabled || pendingRef.current || !variantId) return;
    pendingRef.current = true;
    setStatus('pending');
    setLiveMessage('');

    try {
      const token = getAccessToken();
      const res = await fetch('/api/proxy/cart/items', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ variantId, quantity }),
      });

      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        data?: { cart?: { totals?: { totalItems?: number } } };
      } | null;

      if (!res.ok || !json?.success) {
        setStatus('error');
        setLiveMessage(json?.message || 'Unable to add item to cart');
        return;
      }

      const nextCount = json.data?.cart?.totals?.totalItems;
      if (typeof nextCount === 'number') {
        setCartCount(nextCount);
      }

      setStatus('added');
      setLiveMessage('Added to cart');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT));
        if (openDrawerOnSuccess) {
          window.dispatchEvent(new CustomEvent(OPEN_MINI_CART_EVENT));
        }
      }
      setTimeout(() => setStatus('idle'), 1600);
    } catch {
      setStatus('error');
      setLiveMessage('Network error while adding to cart');
    } finally {
      pendingRef.current = false;
    }
  }

  return (
    <div className={cn('w-full', size === 'md' && 'flex-1')}>
      <button
        type="button"
        disabled={isDisabled}
        onClick={() => void handleAdd()}
        data-testid={testId}
        className={cn(
          'inline-flex w-full cursor-pointer items-center justify-center gap-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55',
          size === 'md'
            ? 'h-11 rounded-xl bg-primary px-5 text-sm text-primary-foreground hover:bg-primary/90'
            : 'h-9 rounded-lg bg-primary/10 px-3 text-xs text-forest hover:bg-primary hover:text-primary-foreground dark:bg-primary/15 dark:text-primary dark:hover:bg-primary dark:hover:text-primary-foreground',
          className
        )}
      >
        {status === 'pending' ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : status === 'added' ? (
          <Check className="h-4 w-4" aria-hidden="true" />
        ) : (
          <ShoppingBag className={size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'} aria-hidden="true" />
        )}
        <span>
          {!inStock
            ? 'Out of Stock'
            : status === 'pending'
              ? 'Adding...'
              : status === 'added'
                ? 'Added'
                : label}
        </span>
      </button>
      <p role="status" aria-live="polite" className="sr-only">
        {liveMessage}
      </p>
      {status === 'error' && liveMessage ? (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {liveMessage}
        </p>
      ) : null}
    </div>
  );
}

