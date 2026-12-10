'use client';

import { RouteErrorView } from '@/components/shared/route-error-view';

export default function CheckoutError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorView
      scope="checkout"
      error={error}
      reset={reset}
      title="Checkout hit a temporary issue"
      message="No duplicate charge was made. Retry below or return to your cart."
    />
  );
}
