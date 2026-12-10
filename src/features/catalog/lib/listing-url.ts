export const LISTING_SORT_OPTIONS = [
  'newest',
  'price_asc',
  'price_desc',
  'name_asc',
  'name_desc',
  'popular',
] as const;

export type ListingSortOption = (typeof LISTING_SORT_OPTIONS)[number];

export interface ListingFilterState {
  q?: string;
  minPrice?: string;
  maxPrice?: string;
  featured?: boolean;
  sort: ListingSortOption;
  page: number;
}

/**
 * Builds a canonical listing URL with stable parameter order (`q`, `minPrice`, `maxPrice`,
 * `featured`, `sort`, `page`) and omits default values.
 */
export function buildListingUrl(
  basePath: string,
  state: Partial<ListingFilterState>
): string {
  const params = new URLSearchParams();

  if (state.q && state.q.trim().length > 0) {
    params.set('q', state.q.trim().slice(0, 100));
  }
  if (state.minPrice) {
    params.set('minPrice', state.minPrice);
  }
  if (state.maxPrice) {
    params.set('maxPrice', state.maxPrice);
  }
  if (state.featured) {
    params.set('featured', 'true');
  }
  if (state.sort && state.sort !== 'newest') {
    params.set('sort', state.sort);
  }
  if (state.page && state.page > 1) {
    params.set('page', String(state.page));
  }

  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function hasActiveListingFilters(state: ListingFilterState): boolean {
  return Boolean(
    state.minPrice || state.maxPrice || state.featured || state.sort !== 'newest'
  );
}
