import type { Metadata } from 'next';
import { CheckoutPageClient } from '@/features/checkout/components/checkout-page-client';

export const metadata: Metadata = {
  title: 'Secure Checkout',
  description: 'Complete your DIANO order securely with Cash on Delivery or SSLCOMMERZ.',
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return <CheckoutPageClient />;
}

