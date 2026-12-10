'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ShoppingBag, Trash2, X } from 'lucide-react';
import { getAccessToken } from '@/lib/auth/token-store';
import { useStorefrontAuth } from '@/lib/auth/storefront-auth';
import { buildCloudinaryUrl, IMAGE_BLUR_PLACEHOLDER } from '@/lib/media/cloudinary';
import { MoneyText } from '@/components/shared/money-text';
import { QuantityStepper } from '@/components/shared/quantity-stepper';
import { Skeleton } from '@/components/ui/skeleton';
import type { CartDto } from '../types/cart.types';

export interface MiniCartDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MiniCartDrawer({ open, onOpenChange }: MiniCartDrawerProps) {
  const { setCartCount } = useStorefrontAuth();
  const [cart, setCart] = useState<CartDto | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    if (!open) return;
    let active = true;

    async function load() {
      try {
        const token = getAccessToken();
        const res = await fetch('/api/proxy/cart', {
          method: 'GET',
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) throw new Error('Unable to load cart');
        const json = (await res.json()) as { data?: { cart?: CartDto } };
        if (!active) return;
        const nextCart = json.data?.cart ?? null;
        setCart(nextCart);
        setError(null);
        setLoaded(true);
        if (nextCart) setCartCount(nextCart.totals.totalItems);
      } catch {
        if (!active) return;
        setError('Unable to load your cart right now.');
        setLoaded(true);
      }
    }

    void load();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onOpenChange(false);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, setCartCount, onOpenChange]);

  function handleQuantityChange(variantId: string, nextQty: number) {
    const previous = cart;
    if (cart) {
      const nextItems = cart.items.map((i) =>
        i.variantId === variantId ? { ...i, quantity: nextQty } : i
      );
      const nextTotalItems = nextItems.reduce((sum, i) => sum + i.quantity, 0);
      setCart({
        ...cart,
        items: nextItems,
        totals: { ...cart.totals, totalItems: nextTotalItems },
      });
      setCartCount(nextTotalItems);
    }

    const existing = debounceTimers.current.get(variantId);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(async () => {
      try {
        const token = getAccessToken();
        const res = await fetch(`/api/proxy/cart/items/${encodeURIComponent(variantId)}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ quantity: nextQty }),
        });
        if (!res.ok) throw new Error('Update failed');
        const json = (await res.json()) as { data?: { cart?: CartDto } };
        if (json.data?.cart) {
          setCart(json.data.cart);
          setCartCount(json.data.cart.totals.totalItems);
        }
      } catch {
        if (previous) {
          setCart(previous);
          setCartCount(previous.totals.totalItems);
        }
        setError('Could not update item quantity.');
      }
    }, 300);

    debounceTimers.current.set(variantId, timer);
  }

  async function handleRemove(variantId: string) {
    const previous = cart;
    if (cart) {
      const nextItems = cart.items.filter((i) => i.variantId !== variantId);
      const nextTotalItems = nextItems.reduce((sum, i) => sum + i.quantity, 0);
      setCart({
        ...cart,
        items: nextItems,
        totals: { ...cart.totals, totalItems: nextTotalItems, distinctItems: nextItems.length },
      });
      setCartCount(nextTotalItems);
    }

    try {
      const token = getAccessToken();
      const res = await fetch(`/api/proxy/cart/items/${encodeURIComponent(variantId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Remove failed');
      const json = (await res.json()) as { data?: { cart?: CartDto } };
      if (json.data?.cart) {
        setCart(json.data.cart);
        setCartCount(json.data.cart.totals.totalItems);
      }
    } catch {
      if (previous) {
        setCart(previous);
        setCartCount(previous.totals.totalItems);
      }
      setError('Could not remove item.');
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[var(--z-modal)] flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping cart" data-testid="mini-cart-drawer">
      <div
        className="fixed inset-0 bg-scrim/55 backdrop-blur-xs"
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-background shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-forest dark:text-primary" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-foreground">
              Your Cart ({cart?.totals.totalItems ?? 0})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close cart drawer"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-mint hover:text-forest"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error ? (
            <p role="alert" className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          ) : null}

          {!loaded && !cart ? (
            <div className="space-y-4">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : !cart || cart.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <ShoppingBag className="h-10 w-10 text-muted-foreground/60" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-foreground">Your cart is empty</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Browse our collections to add items.
              </p>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="mt-5 inline-flex h-10 cursor-pointer items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Continue shopping
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {cart.items.map((item) => {
                const imgSrc = item.thumbnailUrl
                  ? buildCloudinaryUrl(item.thumbnailUrl, { width: 160 })
                  : null;
                return (
                  <li key={item.variantId} className="flex gap-3 py-4">
                    <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-mint/40">
                      {imgSrc ? (
                        <Image
                          src={imgSrc}
                          alt={item.name}
                          fill
                          sizes="64px"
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
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 text-sm font-semibold text-foreground">
                          {item.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => void handleRemove(item.variantId)}
                          aria-label={`Remove ${item.name}`}
                          className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="text-xs text-muted-foreground">{item.sku}</p>
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <QuantityStepper
                          value={item.quantity}
                          min={1}
                          max={99}
                          onChange={(qty) => handleQuantityChange(item.variantId, qty)}
                        />
                        <MoneyText amount={item.lineTotal} className="text-sm font-bold" />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {cart && cart.items.length > 0 ? (
          <div className="space-y-3 border-t border-border bg-card px-5 py-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Subtotal (server calculated)</span>
              <MoneyText amount={cart.totals.subtotal} className="text-base font-extrabold" />
            </div>
            <p className="text-xs text-muted-foreground">
              Shipping charges and coupons are calculated at checkout.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/cart"
                onClick={() => onOpenChange(false)}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-background text-sm font-semibold text-foreground hover:bg-mint"
              >
                View cart
              </Link>
              <Link
                href="/checkout"
                onClick={() => onOpenChange(false)}
                className="inline-flex h-11 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Checkout
              </Link>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
