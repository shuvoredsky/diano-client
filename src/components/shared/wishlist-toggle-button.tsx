'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { useAuth } from '@/features/auth/components/auth-provider';
import { savePendingGuestIntent } from '@/features/auth/api/auth-api';
import { useToggleWishlistMutation, useWishlistQuery } from '@/hooks/use-wishlist';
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
  productId,
  productSlug,
  productName,
  price,
  size = 'sm',
  className,
}: WishlistToggleButtonProps) {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const wishlistQuery = useWishlistQuery(isAuthenticated);
  const toggleMutation = useToggleWishlistMutation();

  const productHref = `/products/${encodeURIComponent(productSlug)}`;
  const loginReturnHref = `/login?returnTo=${encodeURIComponent(productHref)}`;

  const isSaved = Boolean(
    isAuthenticated &&
      variantId &&
      wishlistQuery.data?.items.some((item) => item.variantId === variantId)
  );

  const sizeClass = size === 'md' ? 'h-11 w-11 rounded-xl border border-border' : 'h-8 w-8 rounded-full shadow-xs backdrop-blur-xs';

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

  function handleClick() {
    if (!isAuthenticated) {
      if (variantId) {
        savePendingGuestIntent({
          type: 'wishlist',
          variantId,
          productSlug,
        });
      }
      router.push(loginReturnHref);
      return;
    }

    if (!variantId) return;

    toggleMutation.mutate({
      variantId,
      isCurrentlySaved: isSaved,
      optimisticMeta: { productId, productName, price },
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={toggleMutation.isPending}
      aria-pressed={isSaved}
      aria-label={
        isAuthenticated
          ? isSaved
            ? `Remove ${productName} from wishlist`
            : `Save ${productName} to wishlist`
          : `Sign in to save ${productName} to wishlist`
      }
      data-testid={`wishlist-toggle-${variantId ?? productSlug}`}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center bg-card/90 transition-colors hover:bg-mint',
        isSaved ? 'text-destructive' : 'text-foreground hover:text-forest',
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
