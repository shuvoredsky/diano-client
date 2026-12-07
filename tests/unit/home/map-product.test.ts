import { describe, expect, it } from 'vitest';
import {
  compareDecimalStrings,
  flattenOrderedSections,
  mapFeaturedProductToCard,
  mapSectionProductToCard,
  sortSectionsByDisplayOrder,
} from '@/features/home/api/map-product';
import type { HomeSectionNode } from '@/features/home/types/home.types';

describe('Home Product Mapper & Sections Ordering', () => {
  it('compareDecimalStrings compares Decimal strings accurately without float math', () => {
    expect(compareDecimalStrings('1999.99', '1999.98')).toBe(1);
    expect(compareDecimalStrings('0.10', '0.1')).toBe(0);
    expect(compareDecimalStrings('950.00', '1200.00')).toBe(-1);
  });

  it('mapSectionProductToCard maps Decimal strings, compareAtPrice, out-of-stock, missing image & missing rating', () => {
    const mapped = mapSectionProductToCard({
      id: 'p1',
      name: 'Emerald Panjabi',
      slug: 'emerald-panjabi',
      primaryImage: 'https://res.cloudinary.com/diano/image/upload/p1.jpg',
      price: '1850.50',
      mrp: '2200.00',
      averageRating: 4.8,
      reviewCount: 15,
      variantsCount: 2,
    });

    expect(mapped.price).toBe('1850.50');
    expect(mapped.compareAtPrice).toBe('2200.00');
    expect(mapped.isSale).toBe(true);
    expect(mapped.inStock).toBe(true);
    expect(mapped.rating).toBe(4.8);
    expect(mapped.reviewCount).toBe(15);

    const edge = mapSectionProductToCard({
      id: 'p2',
      name: 'Sold Out Item',
      slug: 'sold-out',
      primaryImage: null,
      images: [],
      price: '1000',
      mrp: '1000',
      averageRating: 0,
      reviewCount: 0,
      variantsCount: 0,
    });

    expect(edge.compareAtPrice).toBeNull();
    expect(edge.isSale).toBe(false);
    expect(edge.inStock).toBe(false);
    expect(edge.imageUrl).toBeNull();
    expect(edge.rating).toBeUndefined();
    expect(edge.reviewCount).toBeUndefined();
  });

  it('mapFeaturedProductToCard derives price and stock from active variants & pricing DTO', () => {
    const mapped = mapFeaturedProductToCard({
      id: 'f1',
      name: 'Forest Tote',
      slug: 'forest-tote',
      pricing: { sellingPrice: '950.00', mrp: '1200.00' },
      variants: [
        { id: 'v1', price: '1100.00', isActive: true, stock: 0 },
        { id: 'v2', price: '950.00', isActive: true, stock: 5 },
      ],
      images: [{ url: 'https://res.cloudinary.com/diano/image/upload/tote.jpg', isPrimary: true }],
    });

    expect(mapped.price).toBe('950.00');
    expect(mapped.compareAtPrice).toBe('1200.00');
    expect(mapped.inStock).toBe(true);

    const oos = mapFeaturedProductToCard({
      id: 'f2',
      name: 'No Stock Tote',
      slug: 'no-stock-tote',
      variants: [{ id: 'v3', price: '950.00', isActive: true, stock: 0 }],
      images: [],
    });

    expect(oos.inStock).toBe(false);
    expect(oos.imageUrl).toBeNull();
  });

  it('sortSectionsByDisplayOrder and flattenOrderedSections always put Order 1 first including nested children', () => {
    const shuffled: HomeSectionNode[] = [
      { id: 's3', name: 'Winter', slug: 'winter', displayOrder: 3, children: [] },
      {
        id: 's1',
        name: 'Eid Collection',
        slug: 'eid-collection',
        displayOrder: 1,
        children: [
          { id: 's1-b', name: 'Eid Kids', slug: 'eid-kids', displayOrder: 2, children: [] },
          { id: 's1-a', name: 'Eid Men', slug: 'eid-men', displayOrder: 1, children: [] },
        ],
      },
      { id: 's2', name: 'New Arrivals', slug: 'new-arrivals', displayOrder: 2, children: [] },
    ];

    const sorted = sortSectionsByDisplayOrder(shuffled);
    expect(sorted.map((s) => s.slug)).toEqual(['eid-collection', 'new-arrivals', 'winter']);
    expect(sorted[0]?.children?.map((c) => c.slug)).toEqual(['eid-men', 'eid-kids']);

    const flattened = flattenOrderedSections(shuffled);
    expect(flattened.map((s) => s.slug)).toEqual([
      'eid-collection',
      'eid-men',
      'eid-kids',
      'new-arrivals',
      'winter',
    ]);
  });
});
