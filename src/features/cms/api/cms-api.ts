import { getCached } from '@/lib/api/server-client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { isApiClientError } from '@/lib/api/api-error';

export type CmsBlock =
  | { type: 'heading'; level?: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: 'richText'; html: string }
  | { type: 'image'; url: string; altText?: string; caption?: string }
  | { type: 'list'; items: string[]; ordered?: boolean }
  | { type: 'faq'; items: Array<{ question: string; answer: string }> }
  | { type: 'cta'; title: string; subtitle?: string; buttonText: string; buttonUrl?: string };

export interface PublicPageDetail {
  id?: string;
  slug: string;
  title: string;
  type?: string;
  content?: string | null;
  blocks?: CmsBlock[] | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  updatedAt?: string | null;
}

export async function getPublicPageBySlug(slug: string): Promise<PublicPageDetail | null> {
  try {
    const res = await getCached<PublicPageDetail>(API_ENDPOINTS.PUBLIC.PAGE_BY_SLUG(slug), {
      revalidate: 300,
      tags: ['pages', `page:${slug}`],
    });
    return res.data;
  } catch (err) {
    if (isApiClientError(err) && err.statusCode === 404) {
      return null;
    }
    return null;
  }
}
