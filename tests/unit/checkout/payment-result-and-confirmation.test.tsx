import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { PaymentResultClient } from '@/features/checkout/components/payment-result-client';
import { OrderConfirmationClient } from '@/features/checkout/components/order-confirmation-client';
import { checkoutApi } from '@/features/checkout/api/checkout-api';
import { saveOrderConfirmationSnapshot } from '@/features/checkout/lib/checkout-helpers';

let mockSearchParams = new URLSearchParams('orderId=ord-99&status=success&tranId=TR-1');

vi.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParams,
}));

vi.mock('@/features/auth/components/auth-provider', () => ({
  useAuth: () => ({ isAuthenticated: false, user: null, status: 'anonymous' }),
}));

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Section 5 — PaymentResultClient & OrderConfirmationClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    mockSearchParams = new URLSearchParams('orderId=ord-99&status=success&tranId=TR-1');
  });

  it('NEVER trusts URL status=success when server returns FAILED, and strips query params', async () => {
    const replaceSpy = vi.spyOn(window.history, 'replaceState');
    window.history.pushState({}, '', '/payment/result?orderId=ord-99&status=success&tranId=TR-1');

    vi.spyOn(checkoutApi, 'getPaymentStatus').mockResolvedValueOnce({
      orderId: 'ord-99',
      orderNumber: 'DNO-2026-9999',
      orderStatus: 'PENDING',
      paymentStatus: 'FAILED',
      payments: [],
    });

    wrap(<PaymentResultClient />);

    expect(await screen.findByText(/payment failed/i)).toBeInTheDocument();
    expect(screen.queryByText(/payment confirmed/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('retry-payment-btn')).toBeInTheDocument();
    expect(replaceSpy).toHaveBeenCalledWith({}, '', '/payment/result');
  });

  it('renders Payment Confirmed when server returns PAID', async () => {
    vi.spyOn(checkoutApi, 'getPaymentStatus').mockResolvedValueOnce({
      orderId: 'ord-99',
      orderNumber: 'DNO-2026-9999',
      orderStatus: 'CONFIRMED',
      paymentStatus: 'PAID',
      payments: [],
    });

    wrap(<PaymentResultClient />);
    expect(await screen.findByText(/payment confirmed/i)).toBeInTheDocument();
  });

  it('OrderConfirmationClient renders snapshot when present and safe fallback when missing', () => {
    const { unmount } = wrap(<OrderConfirmationClient />);
    expect(screen.getByTestId('order-confirmation-fallback')).toBeInTheDocument();
    unmount();

    saveOrderConfirmationSnapshot({
      orderId: 'ord-99',
      orderNumber: 'DNO-2026-9999',
      paymentMethod: 'COD',
      paymentStatus: 'PENDING',
      orderStatus: 'PENDING',
      totals: {
        subtotal: '1850.00',
        shippingCharge: '80.00',
        discount: '0.00',
        tax: '0.00',
        grandTotal: '1930.00',
      },
      items: [{ name: 'Emerald Cotton Panjabi', sku: 'PNJ-EM-M', quantity: 1, lineTotal: '1850.00' }],
    });

    wrap(<OrderConfirmationClient />);
    expect(screen.getByTestId('confirmation-order-number')).toHaveTextContent('DNO-2026-9999');
    expect(screen.getByTestId('confirmation-grand-total')).toHaveTextContent('1,930.00');
  });
});
