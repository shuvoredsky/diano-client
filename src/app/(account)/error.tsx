'use client';

import { RouteErrorView } from '@/components/shared/route-error-view';

export default function AccountError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteErrorView scope="account" error={error} reset={reset} title="Account temporarily unavailable" />;
}
