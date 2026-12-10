'use client';

import Link from 'next/link';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
        <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-border bg-card p-8 text-center">
          <h1 className="text-2xl font-extrabold">DIANO is temporarily unavailable</h1>
          <p className="text-sm text-muted-foreground">
            An unexpected error occurred. Please retry or return to the homepage.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              Reload
            </button>
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-xl border border-border px-5 text-sm font-semibold"
            >
              Home
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
