import type { Metadata } from 'next';
import { resolveMediaUrl } from '@/lib/media/resolve-media-url';
import { serializeJsonLd } from '@/lib/seo/json-ld';
import { isVariantAvailable } from './variant-utils';
import type {
  CatalogProductDetail,
  ProductRatingSummary,
  ResolvedCategoryPath,
} from '../types/catalog.types';

export { serializeJsonLd };

function getSiteOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    try {
      return new URL(raw).origin;
    } catch {
      // fall back
    }
  }
  return 'http://localhost:3000';
}

export function buildBreadcrumbJsonLd(
  items: Array<{ label: string; href?: string }>
): Record<string, unknown> {
  const origin = getSiteOrigin();
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.label,
      ...(item.href ? { item: `${origin}${item.href}` } : {}),
    })),
  };
}

export function buildCategoryMetadata(
  resolved: ResolvedCategoryPath,
  options: { noIndex: boolean }
): Metadata {
  const origin = getSiteOrigin();
  const title = resolved.node.name;
  const description = `Shop ${resolved.node.name} at DIANO — curated Bangladeshi apparel and essentials.`;
  const safeImage = resolveMediaUrl(resolved.node.image, { isProduction: true });

  return {
    title,
    description,
    alternates: { canonical: `${origin}${resolved.canonicalPath}` },
    ...(options.noIndex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: 'website',
      title,
      description,
      url: `${origin}${resolved.canonicalPath}`,
      ...(safeImage ? { images: [{ url: safeImage, alt: title }] } : {}),
    },
  };
}

export function buildSearchMetadata(query?: string): Metadata {
  const origin = getSiteOrigin();
  return {
    title: query ? `Search: ${query}` : 'Search',
    description: 'Search products and collections on DIANO.',
    alternates: { canonical: `${origin}/search` },
    robots: { index: false, follow: true },
  };
}

export function buildSectionMetadata(
  section: { name: string; slug: string; description?: string | null },
  options: { noIndex: boolean }
): Metadata {
  const origin = getSiteOrigin();
  const canonical = `${origin}/sections/${encodeURIComponent(section.slug)}`;
  const description =
    section.description || `Explore ${section.name} curated collection on DIANO.`;

  return {
    title: section.name,
    description,
    alternates: { canonical },
    ...(options.noIndex ? { robots: { index: false, follow: true } } : {}),
  };
}

export function buildProductMetadata(product: CatalogProductDetail): Metadata {
  const origin = getSiteOrigin();
  const canonical = `${origin}/products/${encodeURIComponent(product.slug)}`;
  const title = product.metaTitle || product.name;
  const description =
    product.metaDescription ||
    product.shortDescription ||
    `Shop ${product.name} at DIANO.`;

  const primaryImg = product.images.find((i) => i.isPrimary) ?? product.images[0];
  const safeOgImage = resolveMediaUrl(primaryImg?.url, { isProduction: true });

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: 'website',
      title,
      description,
      url: canonical,
      ...(safeOgImage ? { images: [{ url: safeOgImage, alt: product.name }] } : {}),
    },
  };
}

export function buildProductJsonLd(
  product: CatalogProductDetail,
  ratingSummary?: ProductRatingSummary
): Record<string, unknown> {
  const origin = getSiteOrigin();
  const url = `${origin}/products/${encodeURIComponent(product.slug)}`;
  const activeVariant =
    product.variants.find(isVariantAvailable) ?? product.variants[0] ?? null;
  const inStock = activeVariant ? isVariantAvailable(activeVariant) : false;
  const price = activeVariant?.price ?? product.pricing?.sellingPrice ?? '0';

  const validImages = product.images
    .map((img) => resolveMediaUrl(img.url, { isProduction: true }))
    .filter((u): u is string => Boolean(u));

  const availability = !inStock
    ? 'https://schema.org/OutOfStock'
    : product.inventoryType === 'PRE_ORDER'
      ? 'https://schema.org/PreOrder'
      : 'https://schema.org/InStock';

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.shortDescription || product.metaDescription || product.name,
    ...(validImages.length > 0 ? { image: validImages } : {}),
    ...(activeVariant?.sku ? { sku: activeVariant.sku } : {}),
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'BDT',
      price,
      availability,
    },
    ...(ratingSummary && ratingSummary.totalReviews > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: Number(ratingSummary.averageRating.toFixed(1)),
            reviewCount: ratingSummary.totalReviews,
          },
        }
      : {}),
  };
}
