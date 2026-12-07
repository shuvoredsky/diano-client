import { cache } from 'react';
import { getServerEnv } from '@/config/env';
import { resolveMediaUrl } from '@/lib/media/resolve-media-url';
import { API_ENDPOINTS } from './endpoints';
import { getCached } from './server-client';

export interface SocialLinks {
  facebook?: string;
  instagram?: string;
  youtube?: string;
  twitter?: string;
  tiktok?: string;
}

export interface PublicSiteConfig {
  storeName: string;
  tagline?: string;
  logo?: string;
  favicon?: string;
  phone?: string;
  email?: string;
  address?: string;
  socialLinks?: SocialLinks;
  seoDefaults?: {
    titleTemplate?: string;
    description?: string;
    ogImage?: string;
  };
  contact?: {
    supportPhone?: string;
    supportEmail?: string;
    address?: string;
    supportHours?: string;
  };
}

export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  image?: string | null;
  productCount?: number;
  children?: CategoryNode[];
}

export interface PublicPageNavItem {
  slug: string;
  title: string;
  type: 'POLICY' | 'ABOUT' | 'FAQ' | 'CUSTOM';
}

export interface AnnouncementBanner {
  id: string;
  title: string;
  subtitle?: string | null;
  linkUrl?: string | null;
  ctaText?: string | null;
}

export interface StorefrontShellData {
  siteConfig: PublicSiteConfig;
  categories: CategoryNode[];
  pages: PublicPageNavItem[];
  announcements: AnnouncementBanner[];
}

const DEFAULT_SITE_CONFIG: PublicSiteConfig = {
  storeName: 'DIANO',
  tagline: 'Modern Bangladeshi lifestyle & essentials',
};

const SHELL_REVALIDATE_SECONDS = 300;

function extractArray<T>(data: unknown, nestedKey?: string): T[] {
  if (Array.isArray(data)) {
    return data as T[];
  }
  if (nestedKey && data && typeof data === 'object' && nestedKey in data) {
    const candidate = (data as Record<string, unknown>)[nestedKey];
    if (Array.isArray(candidate)) {
      return candidate as T[];
    }
  }
  return [];
}

/**
 * Cached category tree fetcher deduplicated across layout and page within a single RSC request.
 */
export const getCachedCategories = cache(async (): Promise<CategoryNode[]> => {
  try {
    const res = await getCached<CategoryNode[] | { categories: CategoryNode[] }>(
      API_ENDPOINTS.CATALOG.CATEGORIES,
      {
        revalidate: SHELL_REVALIDATE_SECONDS,
        tags: ['categories'],
      }
    );
    return extractArray<CategoryNode>(res.data, 'categories');
  } catch {
    return [];
  }
});

/**
 * Cached public site-config fetcher deduplicated across layout, metadata, and page.
 */
export const getCachedSiteConfig = cache(async (): Promise<PublicSiteConfig> => {
  try {
    const res = await getCached<PublicSiteConfig>(API_ENDPOINTS.PUBLIC.SITE_CONFIG, {
      revalidate: SHELL_REVALIDATE_SECONDS,
      tags: ['site-config'],
    });
    const merged: PublicSiteConfig = res.data
      ? { ...DEFAULT_SITE_CONFIG, ...res.data }
      : DEFAULT_SITE_CONFIG;
    const { API_BASE_URL } = getServerEnv();
    return {
      ...merged,
      logo: resolveMediaUrl(merged.logo, { apiOrigin: API_BASE_URL }) ?? undefined,
      favicon: resolveMediaUrl(merged.favicon, { apiOrigin: API_BASE_URL }) ?? undefined,
    };
  } catch {
    return DEFAULT_SITE_CONFIG;
  }
});

/**
 * Fetches all Storefront Shell data directly from `API_BASE_URL` with ISR caching.
 * Uses `Promise.allSettled` so a single failing or offline endpoint never breaks the layout.
 */
export async function getStorefrontShellData(): Promise<StorefrontShellData> {
  const [siteConfig, categories, pagesRes, bannersRes] = await Promise.all([
    getCachedSiteConfig(),
    getCachedCategories(),
    getCached<PublicPageNavItem[] | { pages: PublicPageNavItem[] }>(API_ENDPOINTS.PUBLIC.PAGES, {
      revalidate: SHELL_REVALIDATE_SECONDS,
      tags: ['pages'],
    }).catch(() => null),
    getCached<AnnouncementBanner[] | { banners: AnnouncementBanner[] }>(
      API_ENDPOINTS.PUBLIC.BANNERS,
      {
        revalidate: SHELL_REVALIDATE_SECONDS,
        tags: ['banners'],
        searchParams: { placement: 'ANNOUNCEMENT_BAR' },
      }
    ).catch(() => null),
  ]);

  const pages = pagesRes ? extractArray<PublicPageNavItem>(pagesRes.data, 'pages') : [];
  const announcements = bannersRes
    ? extractArray<AnnouncementBanner>(bannersRes.data, 'banners')
    : [];

  return {
    siteConfig,
    categories,
    pages,
    announcements,
  };
}
