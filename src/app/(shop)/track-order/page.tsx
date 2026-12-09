import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { TrackOrderClient } from '@/features/track-order/components/track-order-client';

export const metadata: Metadata = {
  title: 'Track Order',
  description: 'Check the real-time delivery status of your DIANO order.',
  robots: { index: false, follow: true },
};

export default function TrackOrderPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Track Order' }]} />

      <div className="flex flex-col items-center space-y-2 text-center">
        <h1 className="font-display text-2xl font-extrabold tracking-wide text-forest uppercase dark:text-primary sm:text-3xl">
          Track Order
        </h1>
        <span className="h-1 w-14 rounded-full bg-forest" aria-hidden="true" />
      </div>

      <TrackOrderClient />
    </div>
  );
}
