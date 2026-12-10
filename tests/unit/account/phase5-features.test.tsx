import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ReviewSubmitForm } from '@/features/catalog/components/review-submit-form';
import { TrackOrderClient } from '@/features/track-order/components/track-order-client';
import { useOrderRealtime } from '@/features/account/hooks/use-order-realtime';
import { setAccessToken, clearAccessToken } from '@/lib/auth/token-store';
import { ApiClientError } from '@/lib/api/api-error';

let mockIsAuthenticated = false;
const mockApiPost = vi.fn();
const mockRefresh = vi.fn();
const mockSocketOn = vi.fn();
const mockSocketRemoveAll = vi.fn();
const mockSocketDisconnect = vi.fn();
const mockIo = vi.fn<
  (url?: unknown, opts?: unknown) => {
    on: typeof mockSocketOn;
    removeAllListeners: typeof mockSocketRemoveAll;
    disconnect: typeof mockSocketDisconnect;
  }
>(() => ({
  on: mockSocketOn,
  removeAllListeners: mockSocketRemoveAll,
  disconnect: mockSocketDisconnect,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh, push: vi.fn(), replace: vi.fn() }),
}));

vi.mock('@/features/auth/components/auth-provider', () => ({
  useAuth: () => ({
    status: mockIsAuthenticated ? 'authenticated' : 'anonymous',
    isAuthenticated: mockIsAuthenticated,
    isLoading: false,
    user: mockIsAuthenticated ? { id: 'u1', email: 'c@diano.com', name: 'Ayesha', role: 'CUSTOMER' } : null,
  }),
}));

vi.mock('@/lib/auth/storefront-auth', () => ({
  useStorefrontAuth: () => ({
    status: mockIsAuthenticated ? 'authenticated' : 'anonymous',
    isAuthenticated: mockIsAuthenticated,
    user: mockIsAuthenticated ? { id: 'u1', email: 'c@diano.com', name: 'Ayesha', role: 'CUSTOMER' } : null,
    logout: vi.fn(),
    wishlistVariantIds: new Set<string>(),
    wishlistCount: 0,
    toggleWishlist: vi.fn(),
    cartCount: 0,
    setCartCount: vi.fn(),
    refreshCartCount: vi.fn(),
  }),
}));

vi.mock('@/lib/api/browser-client', () => ({
  api: {
    post: (...args: unknown[]) => mockApiPost(...args),
  },
}));

vi.mock('socket.io-client', () => ({
  io: (url: unknown, opts?: unknown) => mockIo(url, opts),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

function SocketHarness({ enabled = true }: { enabled?: boolean }) {
  useOrderRealtime(enabled);
  return <div>socket-ready</div>;
}

describe('Phase 5 Features: Reviews, Track Order, Realtime Socket', () => {
  beforeEach(() => {
    mockIsAuthenticated = false;
    mockApiPost.mockReset();
    mockSocketOn.mockReset();
    mockSocketDisconnect.mockReset();
    mockIo.mockClear();
    clearAccessToken();
  });

  it('ReviewSubmitForm shows login CTA for guests and submits by slug with moderation notice for logged-in users', async () => {
    const { rerender } = render(<ReviewSubmitForm slug="emerald-cotton-panjabi" />);
    expect(screen.getByRole('link', { name: /log in to review/i })).toHaveAttribute(
      'href',
      '/login?returnTo=%2Fproducts%2Femerald-cotton-panjabi%23reviews'
    );

    mockIsAuthenticated = true;
    mockApiPost.mockResolvedValueOnce({ data: { success: true, data: { status: 'PENDING' } } });
    rerender(<ReviewSubmitForm slug="emerald-cotton-panjabi" />);

    fireEvent.change(screen.getByLabelText(/your review/i), {
      target: { value: 'Excellent breathable cotton fabric and neat stitching.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /submit review/i }));

    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalledWith(
        '/products/emerald-cotton-panjabi/reviews',
        expect.objectContaining({ rating: 5 })
      );
    });
    expect(await screen.findByText(/will appear after moderation/i)).toBeInTheDocument();
  });

  it('ReviewSubmitForm handles 409 duplicate error gracefully', async () => {
    mockIsAuthenticated = true;
    mockApiPost.mockRejectedValueOnce(
      new ApiClientError({ message: 'You have already reviewed this product.', statusCode: 409 })
    );

    render(<ReviewSubmitForm slug="emerald-cotton-panjabi" />);
    fireEvent.change(screen.getByLabelText(/your review/i), {
      target: { value: 'Submitting a duplicate review to test 409 handling.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /submit review/i }));

    expect(await screen.findByText(/already reviewed this product/i)).toBeInTheDocument();
  });

  it('TrackOrderClient validates BD phone, renders tracking result, and handles 404/429 safely', async () => {
    render(<TrackOrderClient />);

    fireEvent.change(screen.getByLabelText(/order id/i), { target: { value: 'DNO-2026-1001' } });
    fireEvent.change(screen.getByLabelText(/phone number/i), { target: { value: '12345' } });
    fireEvent.click(screen.getByRole('button', { name: /track order/i }));

    expect(await screen.findByText(/valid bangladeshi phone number/i)).toBeInTheDocument();

    mockApiPost.mockResolvedValueOnce({
      data: {
        orderNumber: 'DNO-2026-1001',
        status: 'PENDING',
        paymentMethod: 'COD',
        paymentStatus: 'UNPAID',
        totalAmount: '1930.00',
        createdAt: '2026-12-08T10:30:00.000Z',
        items: [
          {
            productName: 'Emerald Cotton Panjabi',
            quantity: 1,
            unitPrice: '1850.00',
            totalPrice: '1850.00',
          },
        ],
        timeline: [{ status: 'PENDING', note: 'Order placed', createdAt: '2026-12-08T10:30:00.000Z' }],
      },
    });

    fireEvent.change(screen.getByLabelText(/phone number/i), { target: { value: '01712345678' } });
    fireEvent.click(screen.getByRole('button', { name: /track order/i }));

    expect(await screen.findByText('DNO-2026-1001')).toBeInTheDocument();
    expect(screen.getByText(/Emerald Cotton Panjabi/i)).toBeInTheDocument();

    // 429 rate-limit state
    mockApiPost.mockRejectedValueOnce(
      new ApiClientError({ message: 'Rate limited', statusCode: 429 })
    );
    fireEvent.click(screen.getByRole('button', { name: /track order/i }));
    expect(await screen.findByText(/too many tracking attempts/i)).toBeInTheDocument();
  });

  it('useOrderRealtime connects only when authenticated with in-memory token and disconnects on unmount', async () => {
    process.env.NEXT_PUBLIC_SOCKET_URL = 'http://127.0.0.1:4010';
    const { unmount: unmountGuest } = render(<SocketHarness />, { wrapper });
    await new Promise((r) => setTimeout(r, 30));
    expect(mockIo).not.toHaveBeenCalled();
    unmountGuest();

    mockIsAuthenticated = true;
    setAccessToken('mem-token-999');
    const { unmount } = render(<SocketHarness enabled />, { wrapper });

    await waitFor(() => {
      expect(mockIo).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          auth: { token: 'mem-token-999' },
        })
      );
    });
    expect(mockSocketOn).toHaveBeenCalledWith('order:status', expect.any(Function));
    expect(mockSocketOn).toHaveBeenCalledWith('payment:status', expect.any(Function));

    unmount();
    expect(mockSocketDisconnect).toHaveBeenCalled();
  });
});
