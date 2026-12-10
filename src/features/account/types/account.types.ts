export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  gender?: 'MALE' | 'FEMALE' | 'OTHER' | null;
  dateOfBirth?: string | null;
}

export interface CustomerAddress {
  id: string;
  type: 'SHIPPING' | 'BILLING';
  isDefault: boolean;
  fullName: string;
  phone: string;
  alternativePhone?: string | null;
  addressLine: string;
  district: string;
  city: string;
  area?: string | null;
  postalCode?: string | null;
  landmark?: string | null;
}

export interface ConsentPreference {
  channel: 'SMS' | 'EMAIL' | 'WHATSAPP';
  purpose: 'MARKETING' | 'RECOVERY' | 'ANALYTICS';
  isGranted: boolean;
}

export interface LoginHistoryEntry {
  id: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
}

export interface OrderLineItem {
  id: string;
  productName: string;
  variantName?: string | null;
  sku?: string | null;
  quantity: number;
  unitPrice: string;
  totalPrice: string;
}

export interface OrderTimelineEntry {
  status: string;
  note?: string | null;
  createdAt: string;
}

export interface CustomerOrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: 'COD' | 'SSLCOMMERZ';
  totalAmount: string;
  createdAt: string;
  itemsCount?: number;
}

export interface CustomerOrderDetail extends CustomerOrderSummary {
  subtotal: string;
  shippingFee: string;
  discountAmount: string;
  items: OrderLineItem[];
  shippingAddress?: {
    fullName?: string;
    phone?: string;
    addressLine?: string;
    city?: string;
    district?: string;
  };
  timeline?: OrderTimelineEntry[];
}

export interface ReturnReason {
  id: string;
  code: string;
  label: string;
}

export interface CustomerReturnItem {
  id: string;
  orderId: string;
  orderNumber?: string;
  status: string;
  reason: string;
  refundAmount?: string | null;
  createdAt: string;
}

