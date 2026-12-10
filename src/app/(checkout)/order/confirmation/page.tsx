import type { Metadata } from 'next';
import { OrderConfirmationClient } from '@/features/checkout/components/order-confirmation-client';

export const metadata: Metadata = {
  title: 'Order Confirmation',
  description: 'Your DIANO order confirmation summary.',
  robots: { index: false, follow: false },
};

export default function OrderConfirmationPage() {
  return <OrderConfirmationClient />;
}
