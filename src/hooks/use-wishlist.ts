'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api/browser-client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';

export interface WishlistItem {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  variantName: string | null;
  sku: string | null;
  price: string | null;
  compareAtPrice: string | null;
  thumbnailUrl: string | null;
  inventoryType: string;
  isAvailable: boolean;
  createdAt: string;
}

export interface WishlistPayload {
  wishlist: {
    id: string;
    userId: string;
    totalItems: number;
    items: WishlistItem[];
  };
}

export const WISHLIST_QUERY_KEY = ['wishlist'] as const;

export function useWishlistQuery(enabled: boolean) {
  return useQuery({
    queryKey: WISHLIST_QUERY_KEY,
    enabled,
    queryFn: async () => {
      const res = await api.get<WishlistPayload>(API_ENDPOINTS.WISHLIST.ROOT);
      return res.data.wishlist;
    },
  });
}

export function useToggleWishlistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      variantId: string;
      isCurrentlySaved: boolean;
      optimisticMeta?: { productId?: string; productName?: string; price?: string | null };
    }) => {
      if (params.isCurrentlySaved) {
        const res = await api.delete<WishlistPayload>(
          API_ENDPOINTS.WISHLIST.ITEM_BY_VARIANT(params.variantId)
        );
        return res.data.wishlist;
      }
      const res = await api.post<WishlistPayload>(API_ENDPOINTS.WISHLIST.ITEMS, {
        variantId: params.variantId,
      });
      return res.data.wishlist;
    },
    onMutate: async (params) => {
      await queryClient.cancelQueries({ queryKey: WISHLIST_QUERY_KEY });
      const previous = queryClient.getQueryData<WishlistPayload['wishlist']>(WISHLIST_QUERY_KEY);

      if (previous) {
        const nextItems = params.isCurrentlySaved
          ? previous.items.filter((i) => i.variantId !== params.variantId)
          : [
              ...previous.items,
              {
                id: `optimistic-${params.variantId}`,
                productId: params.optimisticMeta?.productId ?? '',
                variantId: params.variantId,
                productName: params.optimisticMeta?.productName ?? 'Saved item',
                variantName: null,
                sku: null,
                price: params.optimisticMeta?.price ?? null,
                compareAtPrice: null,
                thumbnailUrl: null,
                inventoryType: 'READY_STOCK',
                isAvailable: true,
                createdAt: new Date().toISOString(),
              },
            ];

        queryClient.setQueryData<WishlistPayload['wishlist']>(WISHLIST_QUERY_KEY, {
          ...previous,
          totalItems: nextItems.length,
          items: nextItems,
        });
      }

      return { previous };
    },
    onError: (_err, _params, context) => {
      if (context?.previous) {
        queryClient.setQueryData(WISHLIST_QUERY_KEY, context.previous);
      }
      toast.error('Could not update wishlist. Please try again.');
    },
    onSuccess: (updated, params) => {
      queryClient.setQueryData(WISHLIST_QUERY_KEY, updated);
      toast.success(params.isCurrentlySaved ? 'Removed from wishlist' : 'Saved to wishlist');
    },
  });
}

