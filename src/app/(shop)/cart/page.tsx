import type { Metadata } from 'next';
import { QueryProvider } from '@/providers/query-provider';
import { Toaster } from 'sonner';
import { CartPageClient } from '@/features/cart/components/cart-page-client';

export const metadata: Metadata = {
  title: 'Shopping Cart',
  description: 'Review your DIANO shopping cart items before checkout.',
  robots: { index: false, follow: true },
};

export default function CartPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <QueryProvider>
        <CartPageClient />
        <Toaster richColors position="top-right" />
      </QueryProvider>
    </div>
  );
}

