import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { CartPageClient } from '@/features/cart/components/cart-page-client';
import { cartApi } from '@/features/cart/api/cart-api';
import type { CartDto } from '@/features/cart/types/cart.types';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('@/lib/auth/storefront-auth', () => ({
  useStorefrontAuth: () => ({
    setCartCount: vi.fn(),
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const CART: CartDto = {
  id: 'cart-1',
  userId: null,
  isGuest: true,
  items: [
    {
      id: 'ci-1',
      variantId: 'v-em-m',
      productId: 'prod-1',
      name: 'Emerald Cotton Panjabi (M)',
      sku: 'PNJ-EM-M',
      quantity: 2,
      price: '1850.00',
      lineTotal: '3700.00',
      compareAtPrice: '2200.00',
      inventoryType: 'READY_STOCK',
      thumbnailUrl: null,
    },
  ],
  totals: { subtotal: '3700.00', totalItems: 2, distinctItems: 1 },
};

function renderWithQuery(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Section 3 — /cart Page (CartPageClient)', () => {
  beforeEach(() => {
    mockPush.mockReset();
    vi.restoreAllMocks();
  });

  it('renders empty state when cart has 0 items', async () => {
    vi.spyOn(cartApi, 'getCart').mockResolvedValueOnce({
      id: 'cart-empty',
      userId: null,
      isGuest: true,
      items: [],
      totals: { subtotal: '0.00', totalItems: 0, distinctItems: 0 },
    });

    renderWithQuery(<CartPageClient />);
    expect(await screen.findByText(/your shopping cart is empty/i)).toBeInTheDocument();
  });

  it('shows server subtotal, displays blocking validation issues, and blocks checkout CTA', async () => {
    vi.spyOn(cartApi, 'getCart').mockResolvedValue(CART);
    vi.spyOn(cartApi, 'validateCart').mockResolvedValue({
      isValid: false,
      issues: [
        {
          variantId: 'v-em-m',
          issue: 'INSUFFICIENT_STOCK',
          message: 'Only 1 unit remaining in stock.',
        },
      ],
      updatedTotals: CART.totals,
    });

    renderWithQuery(<CartPageClient />);

    expect(await screen.findByText('Emerald Cotton Panjabi (M)')).toBeInTheDocument();
    expect(await screen.findByTestId('cart-validation-banner')).toHaveTextContent(
      /only 1 unit remaining/i
    );
    expect(screen.getByTestId('cart-checkout-cta')).toBeDisabled();
  });

  it('validates and navigates to /checkout when cart has no blocking issues', async () => {
    vi.spyOn(cartApi, 'getCart').mockResolvedValue(CART);
    vi.spyOn(cartApi, 'validateCart').mockResolvedValue({
      isValid: true,
      issues: [],
      updatedTotals: CART.totals,
    });

    renderWithQuery(<CartPageClient />);
    const cta = await screen.findByTestId('cart-checkout-cta');
    expect(cta).toBeEnabled();

    fireEvent.click(cta);
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/checkout');
    });
  });
});

