import { getServerEnv } from '@/config/env';
import { ApiClientError } from '@/lib/api/api-error';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { getCached } from '@/lib/api/server-client';
import {
  mapApiProductToCard,
  mapSectionProductToCard,
  type ApiProductListItemRaw,
  type ProductCardModel,
  type SectionProductRaw,
} from '@/lib/mappers/product-card-mapper';
import { resolveMediaUrl } from '@/lib/media/resolve-media-url';
import type { ListingFilterState } from '../schemas/listing-params';
import type {
  CatalogProductDetail,
  CatalogProductListResult,
  CategoryTopBanner,
  ProductReviewsResult,
  SectionDetailResult,
} from '../types/catalog.types';

export const DEFAULT_LISTING_LIMIT = 12;

export async function getCatalogProducts(options: {
  categoryId?: string;
  filters: ListingFilterState;
  limit?: number;
}): Promise<CatalogProductListResult> {
  const limit = options.limit ?? DEFAULT_LISTING_LIMIT;
  const res = await getCached<ApiProductListItemRaw[]>(API_ENDPOINTS.CATALOG.PRODUCTS, {
    revalidate: 60,
    tags: ['products'],
    searchParams: {
      page: options.filters.page,
      limit,
      categoryId: options.categoryId,
      q: options.filters.q,
      minPrice: options.filters.minPrice,
      maxPrice: options.filters.maxPrice,
      isFeatured: options.filters.featured ? 'true' : undefined,
      sortBy: options.filters.sort,
    },
  });

  const { API_BASE_URL } = getServerEnv();
  const rawItems = Array.isArray(res.data) ? res.data : [];
  const items = rawItems.map((item) => mapApiProductToCard(item, API_BASE_URL));

  const metaObj = (res.meta ?? {}) as Partial<{
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  }>;

  const total = typeof metaObj.total === 'number' ? metaObj.total : items.length;
  const page = typeof metaObj.page === 'number' ? metaObj.page : options.filters.page;
  const pageLimit = typeof metaObj.limit === 'number' ? metaObj.limit : limit;
  const totalPages =
    typeof metaObj.totalPages === 'number'
      ? metaObj.totalPages
      : Math.max(1, Math.ceil(total / pageLimit));

  return {
    items,
    meta: { page, limit: pageLimit, total, totalPages },
  };
}

export async function getProductBySlug(slug: string): Promise<CatalogProductDetail | null> {
  try {
    const res = await getCached<CatalogProductDetail>(API_ENDPOINTS.CATALOG.PRODUCT_BY_SLUG(slug), {
      revalidate: 120,
      tags: ['products', `product:${slug}`],
    });
    if (!res.data) return null;

    const { API_BASE_URL } = getServerEnv();
    return {
      ...res.data,
      images: (res.data.images ?? [])
        .map((img) => ({
          ...img,
          url: resolveMediaUrl(img.url, { apiOrigin: API_BASE_URL }) ?? '',
        }))
        .filter((img) => Boolean(img.url)),
    };
  } catch (err) {
    if (err instanceof ApiClientError && err.statusCode === 404) {
      return null;
    }
    throw err;
  }
}

export async function getRelatedProducts(slug: string): Promise<ProductCardModel[]> {
  try {
    const res = await getCached<ApiProductListItemRaw[]>(
      API_ENDPOINTS.CATALOG.RELATED_PRODUCTS(slug),
      {
        revalidate: 120,
        tags: ['products', `product:${slug}`],
      }
    );
    const { API_BASE_URL } = getServerEnv();
    const rawItems = Array.isArray(res.data) ? res.data : [];
    return rawItems.map((item) => mapApiProductToCard(item, API_BASE_URL));
  } catch {
    return [];
  }
}

export async function getProductReviews(
  slug: string,
  page = 1,
  limit = 5
): Promise<ProductReviewsResult> {
  const empty: ProductReviewsResult = {
    summary: {
      averageRating: 0,
      totalReviews: 0,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    },
    items: [],
    meta: { page: 1, limit, total: 0, totalPages: 1 },
  };

  try {
    const res = await getCached<ProductReviewsResult>(
      API_ENDPOINTS.CATALOG.PRODUCT_REVIEWS(slug),
      {
        revalidate: 60,
        tags: [`reviews:${slug}`],
        searchParams: { page, limit },
      }
    );
    if (!res.data) return empty;
    return res.data;
  } catch {
    return empty;
  }
}

export async function getSectionProductsPage(
  slug: string,
  page = 1,
  limit = DEFAULT_LISTING_LIMIT
): Promise<SectionDetailResult | null> {
  try {
    const res = await getCached<{
      section: SectionDetailResult['section'];
      items: SectionProductRaw[];
      total: number;
      page: number;
      limit: number;
    }>(API_ENDPOINTS.PUBLIC.SECTION_PRODUCTS(slug), {
      revalidate: 120,
      tags: ['sections', 'products'],
      searchParams: { page, limit },
    });

    if (!res.data?.section) return null;
    const { API_BASE_URL } = getServerEnv();
    const items = (res.data.items ?? []).map((item) => mapSectionProductToCard(item, API_BASE_URL));
    const total = res.data.total ?? items.length;
    const pageLimit = res.data.limit ?? limit;

    return {
      section: res.data.section,
      items,
      meta: {
        page: res.data.page ?? page,
        limit: pageLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageLimit)),
      },
    };
  } catch (err) {
    if (err instanceof ApiClientError && err.statusCode === 404) {
      return null;
    }
    throw err;
  }
}

export async function getCategoryTopBanners(): Promise<CategoryTopBanner[]> {
  try {
    const res = await getCached<CategoryTopBanner[]>(API_ENDPOINTS.PUBLIC.BANNERS, {
      revalidate: 300,
      tags: ['banners'],
      searchParams: { placement: 'CATEGORY_TOP' },
    });
    const { API_BASE_URL } = getServerEnv();
    const list = Array.isArray(res.data) ? res.data : [];
    return list
      .map((b) => ({
        ...b,
        desktopImage: resolveMediaUrl(b.desktopImage, { apiOrigin: API_BASE_URL }) ?? '',
      }))
      .filter((b) => Boolean(b.desktopImage));
  } catch {
    return [];
  }
}

/**
 * Small fail-soft product slug list for `generateStaticParams` on `/products/[slug]`.
 */
export async function getStaticProductSlugs(limit = 20): Promise<string[]> {
  try {
    const res = await getCached<ApiProductListItemRaw[]>(API_ENDPOINTS.CATALOG.PRODUCTS, {
      revalidate: 300,
      tags: ['products'],
      searchParams: { page: 1, limit },
    });
    if (!Array.isArray(res.data)) return [];
    return res.data.map((p) => p.slug).filter(Boolean);
  } catch {
    return [];
  }
}
