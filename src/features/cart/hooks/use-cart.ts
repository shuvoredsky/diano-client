'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { isApiClientError } from '@/lib/api/api-error';
import { cartApi } from '../api/cart-api';
import type { CartDto } from '../types/cart.types';

export const CART_QUERY_KEY = ['cart'] as const;

export function useCartQuery(enabled = true) {
  return useQuery({
    queryKey: CART_QUERY_KEY,
    enabled,
    staleTime: 15_000,
    queryFn: () => cartApi.getCart(),
  });
}

export function useAddCartItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ variantId, quantity }: { variantId: string; quantity: number }) =>
      cartApi.addItem(variantId, quantity),
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(CART_QUERY_KEY, updatedCart);
      toast.success('Added to cart');
    },
    onError: (err) => {
      toast.error(isApiClientError(err) ? err.message : 'Unable to add item to cart');
    },
  });
}

export function useUpdateCartItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ variantId, quantity }: { variantId: string; quantity: number }) =>
      cartApi.updateItem(variantId, quantity),
    onMutate: async ({ variantId, quantity }) => {
      await queryClient.cancelQueries({ queryKey: CART_QUERY_KEY });
      const previous = queryClient.getQueryData<CartDto>(CART_QUERY_KEY);
      if (previous) {
        const nextItems =
          quantity <= 0
            ? previous.items.filter((i) => i.variantId !== variantId)
            : previous.items.map((i) => (i.variantId === variantId ? { ...i, quantity } : i));
        const totalItems = nextItems.reduce((sum, i) => sum + i.quantity, 0);
        queryClient.setQueryData<CartDto>(CART_QUERY_KEY, {
          ...previous,
          items: nextItems,
          totals: {
            ...previous.totals,
            totalItems,
            distinctItems: nextItems.length,
          },
        });
      }
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(CART_QUERY_KEY, ctx.previous);
      }
      toast.error(isApiClientError(err) ? err.message : 'Could not update quantity');
    },
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(CART_QUERY_KEY, updatedCart);
    },
  });
}

export function useRemoveCartItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variantId: string) => cartApi.removeItem(variantId),
    onMutate: async (variantId) => {
      await queryClient.cancelQueries({ queryKey: CART_QUERY_KEY });
      const previous = queryClient.getQueryData<CartDto>(CART_QUERY_KEY);
      if (previous) {
        const nextItems = previous.items.filter((i) => i.variantId !== variantId);
        const totalItems = nextItems.reduce((sum, i) => sum + i.quantity, 0);
        queryClient.setQueryData<CartDto>(CART_QUERY_KEY, {
          ...previous,
          items: nextItems,
          totals: {
            ...previous.totals,
            totalItems,
            distinctItems: nextItems.length,
          },
        });
      }
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(CART_QUERY_KEY, ctx.previous);
      }
      toast.error(isApiClientError(err) ? err.message : 'Could not remove item');
    },
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(CART_QUERY_KEY, updatedCart);
    },
  });
}

export function useClearCartMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => cartApi.clearCart(),
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(CART_QUERY_KEY, updatedCart);
      toast.success('Cart cleared');
    },
    onError: (err) => {
      toast.error(isApiClientError(err) ? err.message : 'Unable to clear cart');
    },
  });
}

export function useValidateCartMutation() {
  return useMutation({
    mutationFn: () => cartApi.validateCart(),
  });
}

