export type PaymentMethodProvider = 'COD' | 'SSLCOMMERZ';
export type CheckoutStatus = 'ACTIVE' | 'ABANDONED' | 'RECOVERED' | 'CONVERTED' | 'EXPIRED';

export interface CheckoutSnapshotItem {
  variantId: string;
  name: string;
  sku: string;
  price: string;
  quantity: number;
  lineTotal: string;
  thumbnailUrl: string | null;
}

export interface CheckoutCustomerInfo {
  name: string;
  phone: string;
  email?: string;
  consentForRecovery?: boolean;
}

export interface CheckoutShippingAddress {
  address: string;
  district: string;
  area: string;
  zoneName?: string;
}

export interface CheckoutDeliveryMethod {
  code: string;
  name: string;
  estimatedDays?: string;
}

export interface CheckoutTotalsDto {
  subtotal: string;
  shippingCharge: string;
  discount: string;
  tax: string;
  grandTotal: string;
}

export interface CheckoutSessionSummaryDto {
  sessionId: string;
  status: CheckoutStatus;
  isGuest: boolean;
  expiresAt: string;
  lastActivityAt: string;
  lastCompletedStep: string | null;
  items: CheckoutSnapshotItem[];
  customerInfo: CheckoutCustomerInfo | null;
  shippingAddress: CheckoutShippingAddress | null;
  deliveryMethod: CheckoutDeliveryMethod | null;
  couponCode?: string | null;
  paymentMethod: {
    selected: PaymentMethodProvider | null;
    availableProviders: PaymentMethodProvider[];
  };
  totals: CheckoutTotalsDto;
}

export interface ShippingMethodOption {
  code: string;
  name: string;
  charge: string;
  estimatedDays: string;
  isFree?: boolean;
}

export interface PlacedOrderDto {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: PaymentMethodProvider;
  paymentStatus: string;
  subtotal?: string;
  shippingFee?: string;
  discountAmount?: string;
  totalAmount?: string;
  grandTotal?: string;
  items?: CheckoutSnapshotItem[];
  createdAt?: string;
}

export interface PaymentInitiateResult {
  paymentId: string;
  transactionId: string;
  gatewayUrl: string;
}

export interface PaymentStatusResult {
  orderId: string;
  orderNumber?: string;
  orderStatus: string;
  paymentStatus: string;
  payments: Array<{
    id: string;
    transactionId?: string;
    provider?: string;
    status: string;
    amount?: string;
  }>;
}

