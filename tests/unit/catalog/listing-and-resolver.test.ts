import { describe, expect, it } from 'vitest';
import type { CategoryNode } from '@/lib/api/shell-data';
import {
  buildListingUrl,
  hasActiveListingFilters,
  parseListingParams,
} from '@/features/catalog/schemas/listing-params';
import {
  findCategoryTrailById,
  resolveCategoryPath,
} from '@/features/catalog/api/category-resolver';
import {
  extractAttributeGroups,
  findMatchingVariant,
  getVariantPriceRange,
  isAttributeOptionAvailable,
} from '@/features/catalog/api/variant-utils';
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  serializeJsonLd,
} from '@/features/catalog/api/catalog-seo';
import type { CatalogVariant } from '@/features/catalog/types/catalog.types';

const DEPTH4_TREE: CategoryNode[] = [
  {
    id: 'c1',
    name: 'Men',
    slug: 'men',
    children: [
      {
        id: 'c2',
        name: 'Ethnic',
        slug: 'ethnic',
        children: [
          {
            id: 'c3',
            name: 'Panjabi',
            slug: 'panjabi',
            children: [{ id: 'c4', name: 'Silk Panjabi', slug: 'silk-panjabi', children: [] }],
          },
        ],
      },
    ],
  },
];

const SAMPLE_VARIANTS: CatalogVariant[] = [
  {
    id: 'v1',
    name: 'Emerald / M',
    sku: 'PNJ-EM-M',
    price: '1850.00',
    compareAtPrice: '2200.00',
    attributes: { Color: 'Emerald', Size: 'M' },
    isActive: true,
    stock: 5,
  },
  {
    id: 'v2',
    name: 'Emerald / L',
    sku: 'PNJ-EM-L',
    price: '1950.00',
    compareAtPrice: '2200.00',
    attributes: { Color: 'Emerald', Size: 'L' },
    isActive: true,
    stock: 3,
  },
  {
    id: 'v3',
    name: 'Emerald / XL',
    sku: 'PNJ-EM-XL',
    price: '2050.00',
    compareAtPrice: null,
    attributes: { Color: 'Emerald', Size: 'XL' },
    isActive: false,
    stock: 0,
  },
];

describe('Catalog URL Params, Category Resolver, Variants & SEO', () => {
  it('parses URL params safely, strips control chars, enforces min<=max, and builds canonical URLs', () => {
    const parsed = parseListingParams({
      q: '  panjabi\u0000\u0007  ',
      minPrice: '500',
      maxPrice: '2500.50',
      featured: 'true',
      sort: 'price_asc',
      page: '2',
    });

    expect(parsed).toEqual({
      q: 'panjabi',
      minPrice: '500',
      maxPrice: '2500.50',
      featured: true,
      sort: 'price_asc',
      page: 2,
    });
    expect(hasActiveListingFilters(parsed)).toBe(true);

    expect(buildListingUrl('/categories/men', parsed)).toBe(
      '/categories/men?q=panjabi&minPrice=500&maxPrice=2500.50&featured=true&sort=price_asc&page=2'
    );

    // Defaults omitted, invalid values fall back cleanly
    const fallback = parseListingParams({
      minPrice: '2000',
      maxPrice: '500', // invalid < minPrice -> dropped
      sort: 'not_real',
      page: '-5',
    });
    expect(fallback).toEqual({
      q: undefined,
      minPrice: '2000',
      maxPrice: undefined,
      featured: undefined,
      sort: 'newest',
      page: 1,
    });
    expect(buildListingUrl('/search', { sort: 'newest', page: 1 })).toBe('/search');
  });

  it('resolves depth-4 category paths and returns null for unknown paths', () => {
    const resolved = resolveCategoryPath(DEPTH4_TREE, ['men', 'ethnic', 'panjabi', 'silk-panjabi']);
    expect(resolved?.node.id).toBe('c4');
    expect(resolved?.canonicalPath).toBe('/categories/men/ethnic/panjabi/silk-panjabi');
    expect(resolved?.trail.map((t) => t.name)).toEqual(['Men', 'Ethnic', 'Panjabi', 'Silk Panjabi']);

    expect(resolveCategoryPath(DEPTH4_TREE, ['men', 'unknown'])).toBeNull();
    expect(findCategoryTrailById(DEPTH4_TREE, 'c4').map((t) => t.slug)).toEqual([
      'men',
      'ethnic',
      'panjabi',
      'silk-panjabi',
    ]);
  });

  it('computes variant attribute groups, availability, matching variant, and Decimal price range', () => {
    const groups = extractAttributeGroups(SAMPLE_VARIANTS);
    expect(groups).toEqual([
      { name: 'Color', values: ['Emerald'] },
      { name: 'Size', values: ['M', 'L', 'XL'] },
    ]);

    expect(findMatchingVariant(SAMPLE_VARIANTS, { Color: 'Emerald', Size: 'L' })?.sku).toBe(
      'PNJ-EM-L'
    );
    expect(isAttributeOptionAvailable(SAMPLE_VARIANTS, { Color: 'Emerald' }, 'Size', 'M')).toBe(true);
    expect(isAttributeOptionAvailable(SAMPLE_VARIANTS, { Color: 'Emerald' }, 'Size', 'XL')).toBe(
      false
    );

    expect(getVariantPriceRange(SAMPLE_VARIANTS)).toEqual({
      min: '1850.00',
      max: '1950.00',
      hasRange: true,
    });
  });

  it('builds Product and BreadcrumbList JSON-LD safely escaping </script>', () => {
    const productJsonLd = buildProductJsonLd(
      {
        id: 'p1',
        name: 'Cotton </script><script>alert(1)</script>',
        slug: 'cotton-panjabi',
        description: 'Fine cotton',
        categoryId: 'c3',
        variants: SAMPLE_VARIANTS,
        images: [{ id: 'i1', url: 'https://res.cloudinary.com/diano/image/upload/p1.jpg' }],
      },
      { averageRating: 4.7, totalReviews: 12, distribution: { 1: 0, 2: 0, 3: 0, 4: 4, 5: 8 } }
    );

    const serialized = serializeJsonLd(productJsonLd);
    expect(serialized).not.toContain('</script>');
    expect(serialized).toContain('BDT');
    expect(serialized).toContain('InStock');
    expect(serialized).toContain('AggregateRating');

    const bc = buildBreadcrumbJsonLd([
      { label: 'Home', href: '/' },
      { label: 'Men', href: '/categories/men' },
    ]);
    expect(serializeJsonLd(bc)).toContain('BreadcrumbList');
  });
});
