import { z } from 'zod';
import { compareDecimal, normalizeDecimalString } from '@/lib/format/decimal';
import {
  LISTING_SORT_OPTIONS,
  buildListingUrl,
  hasActiveListingFilters,
  type ListingFilterState,
  type ListingSortOption,
} from '../lib/listing-url';

export {
  LISTING_SORT_OPTIONS,
  buildListingUrl,
  hasActiveListingFilters,
  type ListingFilterState,
  type ListingSortOption,
};

const decimalPriceSchema = z
  .string()
  .trim()
  .regex(/^\d+(?:\.\d{1,2})?$/)
  .transform((val) => normalizeDecimalString(val) ?? undefined);

const searchQuerySchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  // Strip ASCII control characters while preserving Bangla + Latin + punctuation
  .transform((val) => val.replace(/[\u0000-\u001F\u007F]/g, '').trim())
  .refine((val) => val.length > 0);

const sortSchema = z.enum(LISTING_SORT_OPTIONS);

const pageSchema = z
  .string()
  .trim()
  .regex(/^\d+$/)
  .transform((val) => Number.parseInt(val, 10))
  .refine((n) => Number.isSafeInteger(n) && n >= 1 && n <= 1000);

function pickFirst(val: string | string[] | undefined): string | undefined {
  if (Array.isArray(val)) return val[0];
  return val;
}

/**
 * Parses raw Next.js `searchParams` into a safe, validated `ListingFilterState`.
 * Invalid or out-of-range values gracefully fall back to defaults.
 */
export function parseListingParams(
  raw: Record<string, string | string[] | undefined>
): ListingFilterState {
  const qParsed = searchQuerySchema.safeParse(pickFirst(raw.q));
  const minParsed = decimalPriceSchema.safeParse(pickFirst(raw.minPrice));
  const maxParsed = decimalPriceSchema.safeParse(pickFirst(raw.maxPrice));
  const sortParsed = sortSchema.safeParse(pickFirst(raw.sort));
  const pageParsed = pageSchema.safeParse(pickFirst(raw.page));
  const featuredRaw = pickFirst(raw.featured);

  const minPrice = minParsed.success ? minParsed.data : undefined;
  let maxPrice = maxParsed.success ? maxParsed.data : undefined;

  // Enforce minPrice <= maxPrice using exact Decimal comparison
  if (minPrice && maxPrice && compareDecimal(minPrice, maxPrice) === 1) {
    maxPrice = undefined;
  }

  return {
    q: qParsed.success ? qParsed.data : undefined,
    minPrice,
    maxPrice,
    featured: featuredRaw === 'true' ? true : undefined,
    sort: sortParsed.success ? sortParsed.data : 'newest',
    page: pageParsed.success ? pageParsed.data : 1,
  };
}
