import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Skeleton } from '@/components/ui/skeleton';
import { PaymentResultClient } from '@/features/checkout/components/payment-result-client';

export const metadata: Metadata = {
  title: 'Payment Verification',
  description: 'Verifying your DIANO order payment status.',
  robots: { index: false, follow: false },
};

export default function PaymentResultPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-lg">
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      }
    >
      <PaymentResultClient />
    </Suspense>
  );
}
