import type { Metadata } from 'next';
import type { PublicSiteConfig } from '@/lib/api/shell-data';
import { resolveMediaUrl } from '@/lib/media/resolve-media-url';

function getSafeSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    try {
      return new URL(raw).origin;
    } catch {
      // fall through to safe default
    }
  }
  return 'http://localhost:3000';
}

export function buildHomeMetadata(siteConfig: PublicSiteConfig): Metadata {
  const storeName = siteConfig.storeName || 'DIANO';
  const tagline = siteConfig.tagline || 'Modern Bangladeshi lifestyle & essentials';
  const description =
    siteConfig.seoDefaults?.description ||
    'Curated Bangladeshi apparel and lifestyle storefront by DIANO.';
  const siteUrl = getSafeSiteUrl();
  const safeOgImage = resolveMediaUrl(siteConfig.seoDefaults?.ogImage, { isProduction: true });

  return {
    title: {
      absolute: `${storeName} — ${tagline}`,
    },
    description,
    alternates: {
      canonical: `${siteUrl}/`,
    },
    openGraph: {
      type: 'website',
      siteName: storeName,
      title: `${storeName} — ${tagline}`,
      description,
      url: `${siteUrl}/`,
      ...(safeOgImage ? { images: [{ url: safeOgImage, alt: storeName }] } : {}),
    },
  };
}

export function buildHomeJsonLd(siteConfig: PublicSiteConfig): Record<string, unknown> {
  const storeName = siteConfig.storeName || 'DIANO';
  const siteUrl = getSafeSiteUrl();
  const safeLogo = resolveMediaUrl(siteConfig.logo, { isProduction: true });
  const supportPhone = siteConfig.contact?.supportPhone || siteConfig.phone;

  const sameAs = Object.values(siteConfig.socialLinks ?? {})
    .map((url) => resolveMediaUrl(url, { isProduction: true }))
    .filter((url): url is string => Boolean(url));

  const organization: Record<string, unknown> = {
    '@type': 'Organization',
    name: storeName,
    url: `${siteUrl}/`,
    ...(safeLogo ? { logo: safeLogo } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
    ...(supportPhone
      ? {
          contactPoint: {
            '@type': 'ContactPoint',
            telephone: supportPhone,
            contactType: 'customer service',
          },
        }
      : {}),
  };

  const website: Record<string, unknown> = {
    '@type': 'WebSite',
    name: storeName,
    url: `${siteUrl}/`,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${siteUrl}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [organization, website],
  };
}

export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
