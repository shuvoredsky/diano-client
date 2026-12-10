'use client';

import { RouteErrorView } from '@/components/shared/route-error-view';

export default function AuthError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteErrorView scope="auth" error={error} reset={reset} title="Sign-in issue" />;
}
