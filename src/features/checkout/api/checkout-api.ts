import { api } from '@/lib/api/browser-client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import type {
  CheckoutCustomerInfo,
  CheckoutSessionSummaryDto,
  CheckoutShippingAddress,
  PaymentInitiateResult,
  PaymentMethodProvider,
  PaymentStatusResult,
  PlacedOrderDto,
  ShippingMethodOption,
} from '../types/checkout.types';

export const checkoutApi = {
  createSession: () =>
    api.post<CheckoutSessionSummaryDto>(API_ENDPOINTS.CHECKOUT.SESSIONS, {}).then((r) => r.data),

  getSession: (id: string) =>
    api.get<CheckoutSessionSummaryDto>(API_ENDPOINTS.CHECKOUT.SESSION_BY_ID(id)).then((r) => r.data),

  updateCustomerInfo: (id: string, payload: CheckoutCustomerInfo) =>
    api
      .patch<CheckoutSessionSummaryDto>(API_ENDPOINTS.CHECKOUT.CUSTOMER_INFO(id), payload)
      .then((r) => r.data),

  updateShippingInfo: (id: string, payload: CheckoutShippingAddress) =>
    api
      .patch<CheckoutSessionSummaryDto>(API_ENDPOINTS.CHECKOUT.SHIPPING_INFO(id), payload)
      .then((r) => r.data),

  updateDeliveryMethod: (id: string, code: string) =>
    api
      .patch<CheckoutSessionSummaryDto>(API_ENDPOINTS.CHECKOUT.DELIVERY_METHOD(id), { code })
      .then((r) => r.data),

  updatePaymentMethod: (id: string, provider: PaymentMethodProvider) =>
    api
      .patch<CheckoutSessionSummaryDto>(API_ENDPOINTS.CHECKOUT.PAYMENT_METHOD(id), { provider })
      .then((r) => r.data),

  applyCoupon: (id: string, code: string) =>
    api
      .post<{ couponCode: string; discountAmount: string; session?: CheckoutSessionSummaryDto }>(
        API_ENDPOINTS.CHECKOUT.COUPON(id),
        { code }
      )
      .then((r) => r.data),

  removeCoupon: (id: string) =>
    api
      .delete<{ session?: CheckoutSessionSummaryDto }>(API_ENDPOINTS.CHECKOUT.COUPON(id))
      .then((r) => r.data),

  recordEvent: (
    id: string,
    type:
      | 'CHECKOUT_STARTED'
      | 'CUSTOMER_INFO_ENTERED'
      | 'SHIPPING_INFO_ENTERED'
      | 'PAYMENT_METHOD_SELECTED'
      | 'CHECKOUT_STEP_COMPLETED',
    metadata?: { step?: string; method?: string }
  ) =>
    api
      .post<unknown>(API_ENDPOINTS.CHECKOUT.EVENTS(id), { type, metadata: metadata ?? {} })
      .then((r) => r.data),

  getShippingMethods: (params: { district?: string; subtotal?: string }) =>
    api
      .get<ShippingMethodOption[]>(API_ENDPOINTS.CHECKOUT.SHIPPING_METHODS, { params })
      .then((r) => r.data),

  placeOrder: (
    payload: { checkoutSessionId: string; customerNotes?: string },
    idempotencyKey: string
  ) =>
    api
      .post<PlacedOrderDto>(API_ENDPOINTS.ORDERS.ROOT, payload, {
        headers: { 'Idempotency-Key': idempotencyKey },
      })
      .then((r) => r.data),

  initiatePayment: (orderId: string) =>
    api
      .post<PaymentInitiateResult>(API_ENDPOINTS.PAYMENTS.INITIATE, { orderId })
      .then((r) => r.data),

  getPaymentStatus: (orderId: string) =>
    api.get<PaymentStatusResult>(API_ENDPOINTS.PAYMENTS.STATUS(orderId)).then((r) => r.data),
};

