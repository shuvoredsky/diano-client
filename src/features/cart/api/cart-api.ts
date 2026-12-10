import { api } from '@/lib/api/browser-client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import type {
  CartDto,
  CartMergeResult,
  CartResponsePayload,
  CartValidationResult,
} from '../types/cart.types';

export const cartApi = {
  getCart: async (): Promise<CartDto> => {
    const res = await api.get<CartResponsePayload>(API_ENDPOINTS.CART.ROOT);
    return res.data.cart;
  },

  addItem: async (variantId: string, quantity: number): Promise<CartDto> => {
    const res = await api.post<CartResponsePayload>(API_ENDPOINTS.CART.ITEMS, {
      variantId,
      quantity,
    });
    return res.data.cart;
  },

  updateItem: async (variantId: string, quantity: number): Promise<CartDto> => {
    const res = await api.patch<CartResponsePayload>(API_ENDPOINTS.CART.ITEM_BY_VARIANT(variantId), {
      quantity,
    });
    return res.data.cart;
  },

  removeItem: async (variantId: string): Promise<CartDto> => {
    const res = await api.delete<CartResponsePayload>(API_ENDPOINTS.CART.ITEM_BY_VARIANT(variantId));
    return res.data.cart;
  },

  clearCart: async (): Promise<CartDto> => {
    const res = await api.delete<CartResponsePayload>(API_ENDPOINTS.CART.ROOT);
    return res.data.cart;
  },

  validateCart: async (): Promise<CartValidationResult> => {
    const res = await api.post<CartValidationResult>(API_ENDPOINTS.CART.VALIDATE, {});
    return res.data;
  },

  mergeCart: async (): Promise<CartMergeResult> => {
    const res = await api.post<CartMergeResult>(API_ENDPOINTS.CART.MERGE, {});
    return res.data;
  },

  moveWishlistItemToCart: async (variantId: string): Promise<unknown> => {
    const res = await api.post<unknown>(API_ENDPOINTS.WISHLIST.MOVE_TO_CART(variantId), {});
    return res.data;
  },
};

