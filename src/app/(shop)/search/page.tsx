import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { EmptyState } from '@/components/shared/empty-state';
import { SectionBoundary } from '@/components/shared/section-boundary';
import { getCachedCategories } from '@/lib/api/shell-data';
import { getCatalogProducts } from '@/features/catalog/api/catalog-api';
import { ListingSkeleton } from '@/features/catalog/components/listing-skeleton';
import { ListingView } from '@/features/catalog/components/listing-view';
import { buildSearchMetadata } from '@/features/catalog/api/catalog-seo';
import {
  parseListingParams,
  type ListingFilterState,
} from '@/features/catalog/schemas/listing-params';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const filters = parseListingParams(await searchParams);
  return buildSearchMetadata(filters.q);
}

async function SearchResultsStream({ filters }: { filters: ListingFilterState }) {
  const result = await getCatalogProducts({ filters });
  return (
    <ListingView
      basePath="/search"
      filters={filters}
      items={result.items}
      meta={result.meta}
      emptyTitle={`No results for "${filters.q}"`}
      emptyDescription="Try a different keyword, check your spelling, or explore our categories below."
    />
  );
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [rawSearchParams, categories] = await Promise.all([
    searchParams,
    getCachedCategories(),
  ]);

  const filters = parseListingParams(rawSearchParams);
  const query = filters.q;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Search' }]} />

      <div className="space-y-2">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          {query ? `Search results for "${query}"` : 'Search DIANO'}
        </h1>
        {!query ? (
          <p className="text-sm text-muted-foreground">
            Enter a product name, fabric, or style in the search bar above, or browse by category.
          </p>
        ) : null}
      </div>

      {query ? (
        <SectionBoundary
          fallback={<ListingSkeleton count={8} />}
          errorTitle="Search results unavailable"
        >
          <SearchResultsStream filters={filters} />
        </SectionBoundary>
      ) : (
        <div className="space-y-6">
          <EmptyState
            icon={<Search className="h-6 w-6" aria-hidden="true" />}
            title="Start your search"
            description="Search across Panjabis, Kurtas, lifestyle essentials, and curated collections."
          />

          {categories.length > 0 ? (
            <div className="space-y-3">
              <h2 className="font-display text-base font-bold text-foreground">
                Browse Categories
              </h2>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/categories/${encodeURIComponent(cat.slug)}`}
                    className="inline-flex h-9 items-center rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:border-forest hover:bg-mint hover:text-forest"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
