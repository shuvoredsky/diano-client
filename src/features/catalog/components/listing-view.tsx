import Link from 'next/link';
import { Heart, SearchX } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Pagination } from '@/components/shared/pagination';
import { ProductCard } from '@/components/shared/product-card';
import type { ProductCardModel } from '@/lib/mappers/product-card-mapper';
import {
  buildListingUrl,
  hasActiveListingFilters,
  type ListingFilterState,
} from '../schemas/listing-params';
import type { CatalogPaginationMeta } from '../types/catalog.types';
import { ListingControls } from './listing-controls';

export interface ListingViewProps {
  basePath: string;
  filters: ListingFilterState;
  items: ProductCardModel[];
  meta: CatalogPaginationMeta;
  showFilters?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function ListingView({
  basePath,
  filters,
  items,
  meta,
  showFilters = true,
  emptyTitle = 'No products found',
  emptyDescription = 'Try adjusting your filters or browse another category.',
}: ListingViewProps) {
  const clearUrl = buildListingUrl(basePath, { q: filters.q });
  const isFiltered = hasActiveListingFilters(filters);

  const searchParamsRecord: Record<string, string | undefined> = {
    q: filters.q,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    featured: filters.featured ? 'true' : undefined,
    sort: filters.sort !== 'newest' ? filters.sort : undefined,
  };

  return (
    <div id="catalog-results" className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
      {showFilters ? (
        <div className="lg:sticky lg:top-24 lg:self-start">
          <ListingControls basePath={basePath} filters={filters} total={meta.total} />
        </div>
      ) : null}

      <div className={showFilters ? 'space-y-6' : 'space-y-6 lg:col-span-2'}>
        {items.length > 0 ? (
          <>
            <div
              data-testid="catalog-product-grid"
              className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4"
            >
              {items.map((product) => {
                const productHref = `/products/${encodeURIComponent(product.slug)}`;
                const loginReturnHref = `/login?returnTo=${encodeURIComponent(productHref)}`;

                return (
                  <ProductCard
                    key={product.id}
                    name={product.name}
                    slug={product.slug}
                    imageUrl={product.imageUrl}
                    imageAlt={product.imageAlt}
                    price={product.price}
                    compareAtPrice={product.compareAtPrice}
                    rating={product.rating}
                    reviewCount={product.reviewCount}
                    inStock={product.inStock}
                    isSale={product.isSale}
                    wishlistSlot={
                      <Link
                        href={loginReturnHref}
                        prefetch={false}
                        aria-label={`Sign in to save ${product.name} to wishlist`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-card/90 text-foreground shadow-xs backdrop-blur-xs transition-colors hover:bg-mint hover:text-forest"
                      >
                        <Heart className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    }
                    quickAddSlot={
                      <Link
                        href={productHref}
                        className="inline-flex h-8 shrink-0 items-center rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-forest hover:bg-mint hover:text-forest"
                      >
                        View details
                      </Link>
                    }
                  />
                );
              })}
            </div>

            {meta.totalPages > 1 ? (
              <div className="pt-4">
                <Pagination
                  currentPage={meta.page}
                  totalPages={meta.totalPages}
                  basePath={basePath}
                  searchParams={searchParamsRecord}
                />
              </div>
            ) : null}
          </>
        ) : (
          <EmptyState
            icon={<SearchX className="h-6 w-6" aria-hidden="true" />}
            title={emptyTitle}
            description={emptyDescription}
            action={
              isFiltered ? (
                <Link
                  href={clearUrl}
                  className="inline-flex h-10 items-center rounded-lg bg-forest px-5 text-sm font-semibold text-white transition-colors hover:bg-forest/90"
                >
                  Clear filters
                </Link>
              ) : (
                <Link
                  href="/"
                  className="inline-flex h-10 items-center rounded-lg bg-forest px-5 text-sm font-semibold text-white transition-colors hover:bg-forest/90"
                >
                  Back to home
                </Link>
              )
            }
          />
        )}
      </div>
    </div>
  );
}
