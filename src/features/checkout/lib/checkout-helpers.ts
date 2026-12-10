import type { CheckoutSnapshotItem, CheckoutTotalsDto, PaymentMethodProvider } from '../types/checkout.types';

const CONFIRMATION_KEY = 'diano_order_confirmation';
const CONFIRMATION_TTL_MS = 30 * 60 * 1000;

/**
 * Generates an Idempotency-Key once per checkout attempt, reuses it on network/timeout retry
 * of the same attempt, and rotates it only after a definitive result or session/cart change.
 */
export class IdempotencyKeyManager {
  private currentKey: string | null = null;
  private fingerprint: string | null = null;

  getOrCreate(attemptFingerprint: string): string {
    if (this.currentKey && this.fingerprint === attemptFingerprint) {
      return this.currentKey;
    }
    this.fingerprint = attemptFingerprint;
    this.currentKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `idemp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    return this.currentKey;
  }

  rotate(): void {
    this.currentKey = null;
    this.fingerprint = null;
  }
}

/**
 * Validates that a server-returned payment gateway URL is an allowlisted SSLCOMMERZ HTTPS host
 * (or local mock gateway strictly in non-production environments).
 */
export function isAllowedGatewayUrl(
  rawUrl: string,
  nodeEnv: string | undefined = process.env.NODE_ENV
): boolean {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();

    if (parsed.protocol === 'https:') {
      return host === 'sslcommerz.com' || host.endsWith('.sslcommerz.com');
    }

    if (
      nodeEnv !== 'production' &&
      parsed.protocol === 'http:' &&
      (host === '127.0.0.1' || host === 'localhost') &&
      parsed.pathname.startsWith('/mock-gateway/')
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Non-PII order confirmation snapshot stored briefly in sessionStorage (30m TTL)
 * so guests can see their placed order summary on /order/confirmation without exposing
 * phone/email/street address or tokens.
 */
export interface OrderConfirmationSnapshot {
  orderId: string;
  orderNumber: string;
  paymentMethod: PaymentMethodProvider;
  paymentStatus: string;
  orderStatus: string;
  totals: CheckoutTotalsDto;
  items: Array<Pick<CheckoutSnapshotItem, 'name' | 'sku' | 'quantity' | 'lineTotal'>>;
  expiresAt: number;
}

export function saveOrderConfirmationSnapshot(
  snapshot: Omit<OrderConfirmationSnapshot, 'expiresAt'>
): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: OrderConfirmationSnapshot = {
      ...snapshot,
      expiresAt: Date.now() + CONFIRMATION_TTL_MS,
    };
    window.sessionStorage.setItem(CONFIRMATION_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

export function readOrderConfirmationSnapshot(): OrderConfirmationSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(CONFIRMATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OrderConfirmationSnapshot>;
    if (
      !parsed.orderId ||
      !parsed.orderNumber ||
      typeof parsed.expiresAt !== 'number' ||
      parsed.expiresAt < Date.now()
    ) {
      window.sessionStorage.removeItem(CONFIRMATION_KEY);
      return null;
    }
    return parsed as OrderConfirmationSnapshot;
  } catch {
    return null;
  }
}

