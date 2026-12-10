'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import {
  saveStorefrontGuestIntent,
  useStorefrontAuth,
} from '@/lib/auth/storefront-auth';
import { cn } from '@/lib/utils';

export interface WishlistToggleButtonProps {
  variantId?: string | null;
  productId?: string;
  productSlug: string;
  productName: string;
  price?: string | null;
  size?: 'sm' | 'md';
  className?: string;
}

export function WishlistToggleButton({
  variantId,
  productSlug,
  productName,
  size = 'sm',
  className,
}: WishlistToggleButtonProps) {
  const router = useRouter();
  const { isAuthenticated, wishlistVariantIds, toggleWishlist } = useStorefrontAuth();
  const [pending, setPending] = useState(false);

  const productHref = `/products/${encodeURIComponent(productSlug)}`;
  const loginReturnHref = `/login?returnTo=${encodeURIComponent(productHref)}`;
  const isSaved = Boolean(isAuthenticated && variantId && wishlistVariantIds.has(variantId));

  const sizeClass =
    size === 'md'
      ? 'h-11 w-11 rounded-xl border border-border'
      : 'h-8 w-8 rounded-full shadow-xs backdrop-blur-xs';

  // Section cards lacking defaultVariantId (GAP-C24) route cleanly to PDP when logged in
  if (isAuthenticated && !variantId) {
    return (
      <Link
        href={productHref}
        aria-label={`Choose a variant to save ${productName} to wishlist`}
        className={cn(
          'inline-flex items-center justify-center bg-card/90 text-foreground transition-colors hover:bg-mint hover:text-forest',
          sizeClass,
          className
        )}
      >
        <Heart className={size === 'md' ? 'h-5 w-5' : 'h-4 w-4'} aria-hidden="true" />
      </Link>
    );
  }

  async function handleClick() {
    if (!isAuthenticated) {
      if (variantId) {
        saveStorefrontGuestIntent(variantId);
      }
      router.push(loginReturnHref);
      return;
    }
    if (!variantId || pending) return;
    setPending(true);
    try {
      await toggleWishlist(variantId);
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={pending}
      aria-pressed={isSaved}
      aria-label={
        isSaved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`
      }
      data-testid={`wishlist-toggle-${productSlug}`}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center transition-colors disabled:opacity-60',
        isSaved
          ? 'bg-forest text-white hover:bg-forest/90'
          : 'bg-card/90 text-foreground hover:bg-mint hover:text-forest',
        sizeClass,
        className
      )}
    >
      <Heart
        className={cn(size === 'md' ? 'h-5 w-5' : 'h-4 w-4', isSaved && 'fill-current')}
        aria-hidden="true"
      />
    </button>
  );
}
