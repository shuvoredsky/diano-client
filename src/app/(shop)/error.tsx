'use client';

import { RouteErrorView } from '@/components/shared/route-error-view';

export default function ShopError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="px-4 py-12">
      <RouteErrorView scope="shop" error={error} reset={reset} />
    </div>
  );
}
