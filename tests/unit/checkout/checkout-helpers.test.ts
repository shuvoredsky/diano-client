import { describe, expect, it, beforeEach } from 'vitest';
import {
  IdempotencyKeyManager,
  isAllowedGatewayUrl,
  readOrderConfirmationSnapshot,
  saveOrderConfirmationSnapshot,
} from '@/features/checkout/lib/checkout-helpers';
import {
  checkoutCustomerSchema,
  checkoutShippingSchema,
} from '@/features/checkout/schemas/checkout.schemas';

describe('Section 4A — Checkout Schemas, Idempotency Manager & Gateway Allowlist', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('IdempotencyKeyManager reuses key on retry of same attempt and rotates on change or explicit rotate', () => {
    const mgr = new IdempotencyKeyManager();
    const k1 = mgr.getOrCreate('chk-1:COD:1930.00');
    const k2 = mgr.getOrCreate('chk-1:COD:1930.00');
    expect(k1).toBe(k2);

    // Meaningful change rotates key
    const k3 = mgr.getOrCreate('chk-1:SSLCOMMERZ:1930.00');
    expect(k3).not.toBe(k1);

    // Explicit rotate generates new key
    mgr.rotate();
    const k4 = mgr.getOrCreate('chk-1:SSLCOMMERZ:1930.00');
    expect(k4).not.toBe(k3);
  });

  it('isAllowedGatewayUrl allows HTTPS SSLCOMMERZ hosts only in prod and blocks unsafe/evil hosts', () => {
    expect(isAllowedGatewayUrl('https://sandbox.sslcommerz.com/gwprocess/v4/api.php', 'production')).toBe(true);
    expect(isAllowedGatewayUrl('https://securepay.sslcommerz.com/pay', 'production')).toBe(true);
    expect(isAllowedGatewayUrl('http://sandbox.sslcommerz.com/pay', 'production')).toBe(false);
    expect(isAllowedGatewayUrl('https://evil-sslcommerz.com/pay', 'production')).toBe(false);
    expect(isAllowedGatewayUrl('javascript:alert(1)', 'production')).toBe(false);
    // Mock gateway allowed only outside production
    expect(isAllowedGatewayUrl('http://127.0.0.1:4010/mock-gateway/sslcommerz', 'production')).toBe(false);
    expect(isAllowedGatewayUrl('http://127.0.0.1:4010/mock-gateway/sslcommerz', 'test')).toBe(true);
  });

  it('validates BD customer info and shipping address schemas aligned to backend', () => {
    expect(
      checkoutCustomerSchema.safeParse({
        name: 'Ayesha Rahman',
        phone: '01712345678',
        email: 'ayesha@diano.com',
        consentForRecovery: false,
      }).success
    ).toBe(true);

    expect(
      checkoutCustomerSchema.safeParse({
        name: 'A',
        phone: '12345',
      }).success
    ).toBe(false);

    expect(
      checkoutShippingSchema.safeParse({
        address: 'House 14, Road 7, Banani',
        district: 'Dhaka',
        area: 'Banani',
      }).success
    ).toBe(true);
  });

  it('stores and reads non-PII confirmation snapshot in sessionStorage with TTL', () => {
    saveOrderConfirmationSnapshot({
      orderId: 'ord-1',
      orderNumber: 'DNO-2026-1001',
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

    const snap = readOrderConfirmationSnapshot();
    expect(snap?.orderNumber).toBe('DNO-2026-1001');
    expect(snap?.totals.grandTotal).toBe('1930.00');
  });
});

