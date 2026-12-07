import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';

export const metadata: Metadata = {
  title: 'Search',
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = typeof q === 'string' ? q.trim() : '';

  return (
    <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <EmptyState
        icon={<Search className="h-6 w-6" aria-hidden="true" />}
        title={query ? `Search results for "${query}"` : 'Search the catalog'}
        description="Live catalog filtering, sorting, and pagination will be wired in Phase 3."
        action={
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-lg bg-forest px-4 text-sm font-semibold text-white transition-colors hover:bg-forest/90"
          >
            Return home
          </Link>
        }
      />
    </section>
  );
}
