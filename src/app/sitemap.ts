import type { MetadataRoute } from 'next';
import { getCached } from '@/lib/api/server-client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import type { CategoryNode } from '@/lib/api/shell-data';

export const revalidate = 300;

function getSiteOrigin(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
}

function collectCategoryUrls(nodes: CategoryNode[], base: string, prefix = ''): string[] {
  const urls: string[] = [];
  for (const node of nodes) {
    const path = prefix ? `${prefix}/${encodeURIComponent(node.slug)}` : encodeURIComponent(node.slug);
    urls.push(`${base}/categories/${path}`);
    if (node.children && node.children.length > 0) {
      urls.push(...collectCategoryUrls(node.children, base, path));
    }
  }
  return urls;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteOrigin();
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/contact`, changeFrequency: 'monthly', priority: 0.5 },
  ];

  // Categories (all depths, fail-soft)
  try {
    const catRes = await getCached<CategoryNode[]>(API_ENDPOINTS.CATALOG.CATEGORIES, {
      revalidate: 300,
      tags: ['categories'],
    });
    for (const url of collectCategoryUrls(catRes.data ?? [], base)) {
      entries.push({ url, changeFrequency: 'daily', priority: 0.8 });
    }
  } catch {
    // Fail-soft
  }

  // Sections (fail-soft)
  try {
    const secRes = await getCached<Array<{ slug: string; isActive?: boolean; updatedAt?: string }>>(
      API_ENDPOINTS.PUBLIC.SECTIONS,
      { revalidate: 300, tags: ['sections'] }
    );
    for (const sec of secRes.data ?? []) {
      if (sec.isActive === false) continue;
      entries.push({
        url: `${base}/sections/${encodeURIComponent(sec.slug)}`,
        lastModified: sec.updatedAt ? new Date(sec.updatedAt) : undefined,
        changeFrequency: 'daily',
        priority: 0.7,
      });
    }
  } catch {
    // Fail-soft
  }

  // CMS Pages (fail-soft)
  try {
    const pageRes = await getCached<Array<{ slug: string; updatedAt?: string }>>(
      API_ENDPOINTS.PUBLIC.PAGES,
      { revalidate: 300, tags: ['pages'] }
    );
    for (const pg of pageRes.data ?? []) {
      entries.push({
        url: `${base}/pages/${encodeURIComponent(pg.slug)}`,
        lastModified: pg.updatedAt ? new Date(pg.updatedAt) : undefined,
        changeFrequency: 'weekly',
        priority: 0.5,
      });
    }
  } catch {
    // Fail-soft
  }

  // Products (paginated with sane cap: up to 5 pages x 50 = 250 URLs, fail-soft)
  try {
    for (let page = 1; page <= 5; page += 1) {
      const prodRes = await getCached<Array<{ slug: string; updatedAt?: string }>>(
        `${API_ENDPOINTS.CATALOG.PRODUCTS}?page=${page}&limit=50`,
        { revalidate: 300, tags: ['products'] }
      );
      const items = prodRes.data ?? [];
      for (const p of items) {
        entries.push({
          url: `${base}/products/${encodeURIComponent(p.slug)}`,
          lastModified: p.updatedAt ? new Date(p.updatedAt) : undefined,
          changeFrequency: 'daily',
          priority: 0.9,
        });
      }
      if (items.length < 50) break;
    }
  } catch {
    // Fail-soft
  }

  return entries;
}
