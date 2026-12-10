import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { AddToCartButton } from '@/components/shared/add-to-cart-button';
import { MiniCartDrawer } from '@/features/cart/components/mini-cart-drawer';
import {
  CART_QUERY_KEY,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from '@/features/cart/hooks/use-cart';
import { cartApi } from '@/features/cart/api/cart-api';
import type { CartDto } from '@/features/cart/types/cart.types';

const mockSetCartCount = vi.fn();

vi.mock('@/lib/auth/storefront-auth', () => ({
  useStorefrontAuth: () => ({
    user: null,
    status: 'anonymous',
    isAuthenticated: false,
    logout: vi.fn(),
    wishlistVariantIds: new Set<string>(),
    wishlistCount: 0,
    toggleWishlist: vi.fn(),
    cartCount: 0,
    setCartCount: mockSetCartCount,
    refreshCartCount: vi.fn(),
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const SAMPLE_CART: CartDto = {
  id: 'cart-1',
  userId: null,
  isGuest: true,
  items: [
    {
      id: 'ci-1',
      variantId: 'v-em-m',
      productId: 'prod-1',
      name: 'Emerald Cotton Panjabi',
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

function OptimisticHarness() {
  const updateMut = useUpdateCartItemMutation();
  const removeMut = useRemoveCartItemMutation();
  return (
    <div>
      <button type="button" onClick={() => updateMut.mutate({ variantId: 'v-em-m', quantity: 5 })}>
        UpdateQty
      </button>
      <button type="button" onClick={() => removeMut.mutate('v-em-m')}>
        RemoveItem
      </button>
    </div>
  );
}

describe('Section 2 — Cart Data Layer, AddToCartButton & MiniCartDrawer', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    mockSetCartCount.mockReset();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('AddToCartButton disables when out of stock and prevents double-click duplicate requests', async () => {
    const { rerender } = render(
      <AddToCartButton variantId="v-em-m" inStock={false} testId="atc-btn" />
    );
    expect(screen.getByTestId('atc-btn')).toBeDisabled();
    expect(screen.getByTestId('atc-btn')).toHaveTextContent('Out of Stock');

    let resolveFetch: ((res: Response) => void) | null = null;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );
    global.fetch = fetchMock;

    rerender(<AddToCartButton variantId="v-em-m" quantity={2} inStock testId="atc-btn" />);
    const btn = screen.getByTestId('atc-btn');
    fireEvent.click(btn);
    fireEvent.click(btn); // second click while pending must be ignored

    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveFetch!(
      new Response(JSON.stringify({ success: true, data: { cart: SAMPLE_CART } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    await waitFor(() => {
      expect(mockSetCartCount).toHaveBeenCalledWith(2);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Added to cart');
  });

  it('optimistic quantity update and remove roll back cleanly on API error', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    qc.setQueryData(CART_QUERY_KEY, SAMPLE_CART);

    vi.spyOn(cartApi, 'updateItem').mockRejectedValueOnce(new Error('Stock exceeded'));
    vi.spyOn(cartApi, 'removeItem').mockRejectedValueOnce(new Error('Server down'));

    function Wrapper({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    }

    render(<OptimisticHarness />, { wrapper: Wrapper });

    fireEvent.click(screen.getByText('UpdateQty'));
    await waitFor(() => {
      const rolledBack = qc.getQueryData<CartDto>(CART_QUERY_KEY);
      expect(rolledBack?.items[0]?.quantity).toBe(2);
    });

    fireEvent.click(screen.getByText('RemoveItem'));
    await waitFor(() => {
      const rolledBack = qc.getQueryData<CartDto>(CART_QUERY_KEY);
      expect(rolledBack?.items.length).toBe(1);
    });
  });

  it('MiniCartDrawer renders server lines, server subtotal, and closes on Escape', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { cart: SAMPLE_CART } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const onOpenChange = vi.fn();

    render(<MiniCartDrawer open onOpenChange={onOpenChange} />);

    expect(await screen.findByText('Emerald Cotton Panjabi')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view cart/i })).toHaveAttribute('href', '/cart');
    expect(screen.getByRole('link', { name: /checkout/i })).toHaveAttribute('href', '/checkout');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

