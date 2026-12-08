'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { SlidersHorizontal, X } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  buildListingUrl,
  hasActiveListingFilters,
  type ListingFilterState,
  type ListingSortOption,
} from '../schemas/listing-params';

const SORT_LABELS: Array<{ value: ListingSortOption; label: string }> = [
  { value: 'newest', label: 'Newest' },
  { value: 'popular', label: 'Most Popular' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'name_asc', label: 'Name: A to Z' },
  { value: 'name_desc', label: 'Name: Z to A' },
];

export interface ListingControlsProps {
  basePath: string;
  filters: ListingFilterState;
  total: number;
}

export function ListingControls({ basePath, filters, total }: ListingControlsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [sheetOpen, setSheetOpen] = useState(false);

  const [draftMin, setDraftMin] = useState(filters.minPrice ?? '');
  const [draftMax, setDraftMax] = useState(filters.maxPrice ?? '');
  const [draftFeatured, setDraftFeatured] = useState(Boolean(filters.featured));

  function navigate(nextState: Partial<ListingFilterState>) {
    const merged: ListingFilterState = {
      ...filters,
      ...nextState,
      page: nextState.page ?? 1,
    };
    const url = buildListingUrl(basePath, merged);
    startTransition(() => {
      router.push(url, { scroll: false });
    });
  }

  function applyDraftFilters() {
    const cleanMin = draftMin.trim();
    const cleanMax = draftMax.trim();
    navigate({
      minPrice: /^\d+(?:\.\d{1,2})?$/.test(cleanMin) ? cleanMin : undefined,
      maxPrice: /^\d+(?:\.\d{1,2})?$/.test(cleanMax) ? cleanMax : undefined,
      featured: draftFeatured ? true : undefined,
      page: 1,
    });
    setSheetOpen(false);
  }

  function clearAllFilters() {
    setDraftMin('');
    setDraftMax('');
    setDraftFeatured(false);
    navigate({
      minPrice: undefined,
      maxPrice: undefined,
      featured: undefined,
      sort: 'newest',
      page: 1,
    });
    setSheetOpen(false);
  }

  const activeChips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  if (filters.minPrice) {
    activeChips.push({
      key: 'minPrice',
      label: `Min: ৳${filters.minPrice}`,
      onRemove: () => {
        setDraftMin('');
        navigate({ minPrice: undefined, page: 1 });
      },
    });
  }
  if (filters.maxPrice) {
    activeChips.push({
      key: 'maxPrice',
      label: `Max: ৳${filters.maxPrice}`,
      onRemove: () => {
        setDraftMax('');
        navigate({ maxPrice: undefined, page: 1 });
      },
    });
  }
  if (filters.featured) {
    activeChips.push({
      key: 'featured',
      label: 'Featured only',
      onRemove: () => {
        setDraftFeatured(false);
        navigate({ featured: undefined, page: 1 });
      },
    });
  }

  const filterForm = (idPrefix: string) => (
    <div className="space-y-5">
      <div className="space-y-2.5">
        <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Price Range (BDT)
        </p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor={`${idPrefix}-min`} className="sr-only">
              Minimum price in BDT
            </label>
            <input
              id={`${idPrefix}-min`}
              type="text"
              inputMode="decimal"
              placeholder="Min ৳"
              value={draftMin}
              onChange={(e) => setDraftMin(e.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-forest focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-max`} className="sr-only">
              Maximum price in BDT
            </label>
            <input
              id={`${idPrefix}-max`}
              type="text"
              inputMode="decimal"
              placeholder="Max ৳"
              value={draftMax}
              onChange={(e) => setDraftMax(e.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-forest focus:outline-none"
            />
          </div>
        </div>
      </div>

      <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
        <input
          type="checkbox"
          checked={draftFeatured}
          onChange={(e) => setDraftFeatured(e.target.checked)}
          className="h-4 w-4 accent-forest"
        />
        <span>Featured products only</span>
      </label>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={applyDraftFilters}
          disabled={isPending}
          data-testid={`${idPrefix}-apply`}
          className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center rounded-lg bg-forest px-4 text-sm font-semibold text-white transition-colors hover:bg-forest/90 disabled:opacity-60"
        >
          Apply
        </button>
        {hasActiveListingFilters(filters) ? (
          <button
            type="button"
            onClick={clearAllFilters}
            disabled={isPending}
            className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground hover:bg-mint"
          >
            Clear
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            data-testid="mobile-filter-trigger"
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground hover:bg-mint lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Filters</span>
          </button>

          <p className="text-sm text-muted-foreground" data-testid="listing-result-count">
            <span className="font-semibold text-foreground">{total}</span>{' '}
            {total === 1 ? 'product' : 'products'}
            {isPending ? <span className="ml-2 text-xs text-forest">Updating...</span> : null}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="catalog-sort" className="text-xs font-medium text-muted-foreground">
            Sort by
          </label>
          <select
            id="catalog-sort"
            data-testid="catalog-sort-select"
            value={filters.sort}
            onChange={(e) => navigate({ sort: e.target.value as ListingSortOption, page: 1 })}
            disabled={isPending}
            className="h-10 cursor-pointer rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground focus:border-forest focus:outline-none"
          >
            {SORT_LABELS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Active filter chips */}
      {activeChips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              data-testid={`filter-chip-${chip.key}`}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-forest/30 bg-mint px-3 text-xs font-semibold text-foreground transition-colors hover:bg-forest hover:text-white"
            >
              <span>{chip.label}</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="cursor-pointer text-xs font-semibold text-forest hover:underline dark:text-primary"
          >
            Clear all
          </button>
        </div>
      ) : null}

      {/* Desktop Filter Sidebar slot rendered via CSS inside ListingView or inline bar */}
      <aside
        aria-label="Catalog filters"
        className="hidden rounded-2xl border border-border bg-card p-5 lg:block"
      >
        <h2 className="mb-4 font-display text-base font-bold text-foreground">Filter Products</h2>
        {filterForm('desktop-filter')}
      </aside>

      {/* Mobile Filter Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="left"
          data-testid="mobile-filter-sheet"
          className="w-[85vw] max-w-xs overflow-y-auto p-5"
        >
          <SheetHeader className="mb-4 p-0">
            <SheetTitle className="font-display text-lg font-bold text-foreground">
              Filter Products
            </SheetTitle>
          </SheetHeader>
          {filterForm('mobile-filter')}
        </SheetContent>
      </Sheet>
    </div>
  );
}
