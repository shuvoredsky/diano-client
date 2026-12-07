import { getServerEnv } from '@/config/env';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { getCached } from '@/lib/api/server-client';
import { resolveMediaUrl } from '@/lib/media/resolve-media-url';
import type {
  FeaturedProductRaw,
  FlashSaleRaw,
  HomeBanner,
  HomeProductCardModel,
  HomeSectionNode,
  SectionProductRaw,
} from '../types/home.types';
import {
  mapFeaturedProductToCard,
  mapSectionProductToCard,
  sortSectionsByDisplayOrder,
} from './map-product';

function asArray<T>(data: unknown, nestedKey?: string): T[] {
  if (Array.isArray(data)) return data as T[];
  if (nestedKey && data && typeof data === 'object' && nestedKey in data) {
    const val = (data as Record<string, unknown>)[nestedKey];
    if (Array.isArray(val)) return val as T[];
  }
  return [];
}

/**
 * Fetches active banners for a given placement (`HOME_HERO` or `HOME_SECONDARY`).
 * Direct server-to-server ISR cached fetch (`revalidate: 300`, tag `banners`).
 */
export async function getHomeBanners(
  placement: 'HOME_HERO' | 'HOME_SECONDARY'
): Promise<HomeBanner[]> {
  try {
    const res = await getCached<HomeBanner[] | { banners: HomeBanner[] }>(
      API_ENDPOINTS.PUBLIC.BANNERS,
      {
        revalidate: 300,
        tags: ['banners'],
        searchParams: { placement },
      }
    );
    const { API_BASE_URL } = getServerEnv();
    const raw = asArray<HomeBanner>(res.data, 'banners');
    return raw
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((banner) => ({
        ...banner,
        desktopImage: resolveMediaUrl(banner.desktopImage, { apiOrigin: API_BASE_URL }) ?? '',
        mobileImage: resolveMediaUrl(banner.mobileImage, { apiOrigin: API_BASE_URL }),
      }))
      .filter((banner) => Boolean(banner.desktopImage));
  } catch {
    return [];
  }
}

/**
 * Fetches active merchandising sections ordered by `displayOrder` ASC (Order 1 first).
 * Direct server-to-server ISR cached fetch (`revalidate: 120`, tag `sections`).
 */
export async function getPublicSections(): Promise<HomeSectionNode[]> {
  try {
    const res = await getCached<HomeSectionNode[] | { sections: HomeSectionNode[] }>(
      API_ENDPOINTS.PUBLIC.SECTIONS,
      {
        revalidate: 120,
        tags: ['sections'],
      }
    );
    return sortSectionsByDisplayOrder(asArray<HomeSectionNode>(res.data, 'sections'));
  } catch {
    return [];
  }
}

/**
 * Fetches products assigned to a merchandising section (`limit = 10` by default).
 * Intentionally throws on upstream failure so `<SectionBoundary>` renders an isolated ErrorState
 * with Retry without breaking sibling sections.
 */
export async function getSectionProducts(
  slug: string,
  limit = 10
): Promise<HomeProductCardModel[]> {
  const res = await getCached<{ items?: SectionProductRaw[] } | SectionProductRaw[]>(
    API_ENDPOINTS.PUBLIC.SECTION_PRODUCTS(slug),
    {
      revalidate: 120,
      tags: ['sections', 'products'],
      searchParams: { page: 1, limit },
    }
  );
  const { API_BASE_URL } = getServerEnv();
  const items = asArray<SectionProductRaw>(res.data, 'items');
  return items.map((item) => mapSectionProductToCard(item, API_BASE_URL));
}

/**
 * Fetches active flash sales (`revalidate: 60`, tag `flash-sales`).
 */
export async function getActiveFlashSales(): Promise<FlashSaleRaw[]> {
  try {
    const res = await getCached<FlashSaleRaw[] | { flashSales: FlashSaleRaw[] }>(
      API_ENDPOINTS.CATALOG.FLASH_SALES,
      {
        revalidate: 60,
        tags: ['flash-sales'],
      }
    );
    const nowMs = Date.now();
    return asArray<FlashSaleRaw>(res.data, 'flashSales').filter((sale) => {
      if (!sale.isActive) return false;
      const endsMs = Date.parse(sale.endsAt);
      return Number.isFinite(endsMs) && endsMs > nowMs;
    });
  } catch {
    return [];
  }
}

/**
 * Fetches featured products (`revalidate: 120`, tag `products`).
 */
export async function getFeaturedProducts(limit = 10): Promise<HomeProductCardModel[]> {
  try {
    const res = await getCached<FeaturedProductRaw[] | { items: FeaturedProductRaw[] }>(
      API_ENDPOINTS.CATALOG.FEATURED_PRODUCTS,
      {
        revalidate: 120,
        tags: ['products'],
        searchParams: { limit },
      }
    );
    const { API_BASE_URL } = getServerEnv();
    const items = asArray<FeaturedProductRaw>(res.data, 'items');
    return items.map((item) => mapFeaturedProductToCard(item, API_BASE_URL));
  } catch {
    return [];
  }
}
