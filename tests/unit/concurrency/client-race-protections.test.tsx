import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { IdempotencyKeyManager } from '@/features/checkout/lib/checkout-helpers';
import { AddToCartButton } from '@/components/shared/add-to-cart-button';

vi.mock('@/lib/auth/storefront-auth', () => ({
  useStorefrontAuth: () => ({
    setCartCount: vi.fn(),
  }),
}));

describe('Section 2 — Client-Side Concurrency Protections', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reuses the exact same Idempotency-Key across retries of the same attempt and rotates only on change/completion', () => {
    const manager = new IdempotencyKeyManager();
    const k1 = manager.getOrCreate('sess-race-1:1850.00');
    const k2 = manager.getOrCreate('sess-race-1:1850.00');
    expect(k1).toBe(k2);
    expect(k1.length).toBeGreaterThanOrEqual(16);

    // Cart/session fingerprint change rotates automatically
    const kChanged = manager.getOrCreate('sess-race-1:2000.00');
    expect(kChanged).not.toBe(k1);

    // Explicit rotation after definitive result generates a fresh key
    manager.rotate();
    const kAfterRotate = manager.getOrCreate('sess-race-1:2000.00');
    expect(kAfterRotate).not.toBe(kChanged);
  });

  it('prevents duplicate POST /api/proxy/cart/items calls when Add to Cart is rapid-clicked in the same tick', async () => {
    let resolveFetch!: (val: Response) => void;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );

    render(<AddToCartButton variantId="var-1" quantity={1} testId="rapid-add-btn" />);

    const btn = screen.getByTestId('rapid-add-btn');
    act(() => {
      fireEvent.click(btn);
      fireEvent.click(btn);
      fireEvent.click(btn);
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveFetch(
        new Response(
          JSON.stringify({ success: true, data: { cart: { totals: { totalItems: 1 } } } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    });
  });
});
