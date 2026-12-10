export interface CartItemDto {
  id: string;
  variantId: string;
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  price: string;
  lineTotal: string;
  compareAtPrice: string | null;
  inventoryType: string;
  thumbnailUrl: string | null;
}

export interface CartTotalsDto {
  subtotal: string;
  totalItems: number;
  distinctItems: number;
}

export interface CartDto {
  id: string;
  userId: string | null;
  isGuest: boolean;
  items: CartItemDto[];
  totals: CartTotalsDto;
}

export interface CartResponsePayload {
  cart: CartDto;
}

export type CartValidationIssueType =
  | 'PRICE_CHANGED'
  | 'OUT_OF_STOCK'
  | 'INSUFFICIENT_STOCK'
  | 'UNAVAILABLE';

export interface CartValidationIssue {
  variantId: string;
  productId?: string;
  issue: CartValidationIssueType;
  message: string;
  oldPrice?: string;
  newPrice?: string;
  availableQuantity?: number;
  requestedQuantity?: number;
}

export interface CartValidationResult {
  isValid: boolean;
  issues: CartValidationIssue[];
  updatedTotals: CartTotalsDto;
}

export interface CartMergeClampedItem {
  variantId: string;
  requestedQuantity: number;
  mergedQuantity: number;
  reason: 'CLAMPED_TO_STOCK' | 'CLAMPED_TO_LIMIT';
}

export interface CartMergeResult {
  mergedCartId: string;
  itemsCount: number;
  clampedItems: CartMergeClampedItem[];
}

