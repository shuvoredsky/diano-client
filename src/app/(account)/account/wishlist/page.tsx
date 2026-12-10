'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api/browser-client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { isApiClientError } from '@/lib/api/api-error';
import {
  useToggleWishlistMutation,
  useWishlistQuery,
  WISHLIST_QUERY_KEY,
} from '@/hooks/use-wishlist';
import { EmptyState } from '@/components/shared/empty-state';
import { MoneyText } from '@/components/shared/money-text';
import { Skeleton } from '@/components/ui/skeleton';

export default function AccountWishlistPage() {
  const queryClient = useQueryClient();
  const wishlistQuery = useWishlistQuery(true);
  const toggleMutation = useToggleWishlistMutation();
  const moveToCartMutation = useMutation({
    mutationFn: (variantId: string) =>
      api.post(API_ENDPOINTS.WISHLIST.MOVE_TO_CART(variantId), {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WISHLIST_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['cart'] });
      toast.success('Moved item to your cart');
    },
    onError: (err) => {
      toast.error(isApiClientError(err) ? err.message : 'Unable to move item to cart');
    },
  });

  if (wishlistQuery.isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
      </div>
    );
  }

  const items = wishlistQuery.data?.items ?? [];

  return (
    <div className="space-y-6" data-testid="account-wishlist-page">
      <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
        My Wishlist ({items.length})
      </h1>

      {items.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-6 w-6" aria-hidden="true" />}
          title="Your wishlist is empty"
          description="Save items you love while browsing and come back to them anytime."
          action={
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-xl bg-forest px-5 text-sm font-semibold text-white hover:bg-forest/90"
            >
              Explore products
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => (
            <article
              key={item.variantId}
              data-testid={`wishlist-item-${item.variantId}`}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5"
            >
              <div className="space-y-1">
                <p className="font-semibold text-foreground">{item.productName}</p>
                {item.variantName ? (
                  <p className="text-xs text-muted-foreground">{item.variantName}</p>
                ) : null}
                {item.price ? (
                  <MoneyText amount={item.price} className="text-sm font-bold text-foreground" />
                ) : null}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  disabled={!item.isAvailable || moveToCartMutation.isPending}
                  onClick={() => moveToCartMutation.mutate(item.variantId)}
                  data-testid={`wishlist-move-to-cart-${item.variantId}`}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.isAvailable ? 'Move to cart' : 'Out of Stock'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    toggleMutation.mutate({
                      variantId: item.variantId,
                      isCurrentlySaved: true,
                    })
                  }
                  data-testid={`wishlist-remove-${item.variantId}`}
                  className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

