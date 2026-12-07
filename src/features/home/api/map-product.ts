import { resolveMediaUrl } from '@/lib/media/resolve-media-url';
import type {
  FeaturedProductRaw,
  HomeProductCardModel,
  HomeSectionNode,
  SectionProductRaw,
} from '../types/home.types';

/**
 * Normalizes a numeric or Decimal string into a trimmed Decimal string without float arithmetic.
 */
function toDecimalString(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const str = String(value).trim();
  if (!/^-?\d+(\.\d+)?$/.test(str)) return null;
  return str;
}

/**
 * Compares two non-negative Decimal strings purely by string/BigInt minor-unit scaling (zero float math).
 * Returns > 0 if a > b, < 0 if a < b, 0 if equal.
 */
export function compareDecimalStrings(a: string, b: string): number {
  const [aInt = '0', aFrac = ''] = a.split('.');
  const [bInt = '0', bFrac = ''] = b.split('.');
  const scale = Math.max(aFrac.length, bFrac.length);
  const aScaled = BigInt(`${aInt}${aFrac.padEnd(scale, '0')}`);
  const bScaled = BigInt(`${bInt}${bFrac.padEnd(scale, '0')}`);
  if (aScaled > bScaled) return 1;
  if (aScaled < bScaled) return -1;
  return 0;
}

/**
 * Maps a product item returned by `GET /api/v1/public/sections/:slug/products`
 * into canonical `ProductCard` props.
 */
export function mapSectionProductToCard(
  raw: SectionProductRaw,
  apiOrigin?: string
): HomeProductCardModel {
  const price = toDecimalString(raw.price) ?? '0';
  const rawMrp = toDecimalString(raw.mrp);
  const compareAtPrice = rawMrp && compareDecimalStrings(rawMrp, price) > 0 ? rawMrp : null;

  const primaryImage = raw.primaryImage ?? raw.images?.[0] ?? null;
  const imageUrl = resolveMediaUrl(primaryImage, { apiOrigin });

  const ratingNum =
    raw.averageRating !== null && raw.averageRating !== undefined
      ? Number(raw.averageRating)
      : undefined;
  const hasRating = ratingNum !== undefined && Number.isFinite(ratingNum) && ratingNum > 0;
  const reviewCount =
    typeof raw.reviewCount === 'number' && raw.reviewCount > 0 ? raw.reviewCount : undefined;

  const inStock = raw.variantsCount === undefined ? true : raw.variantsCount > 0;

  return {
    id: raw.id,
    name: raw.name,
    slug: raw.slug,
    imageUrl,
    imageAlt: raw.name,
    price,
    compareAtPrice,
    rating: hasRating ? ratingNum : undefined,
    reviewCount,
    inStock,
    isSale: compareAtPrice !== null,
  };
}

/**
 * Maps a `PublicProductDto` returned by `GET /api/v1/products/featured`
 * into canonical `ProductCard` props.
 */
export function mapFeaturedProductToCard(
  raw: FeaturedProductRaw,
  apiOrigin?: string
): HomeProductCardModel {
  const activeVariants = (raw.variants ?? []).filter((v) => v.isActive !== false);

  let lowestVariantPrice: string | null = null;
  let matchingCompareAt: string | null = null;

  for (const variant of activeVariants) {
    const vPrice = toDecimalString(variant.price);
    if (!vPrice) continue;
    if (lowestVariantPrice === null || compareDecimalStrings(vPrice, lowestVariantPrice) < 0) {
      lowestVariantPrice = vPrice;
      matchingCompareAt = toDecimalString(variant.compareAtPrice);
    }
  }

  const price =
    toDecimalString(raw.pricing?.sellingPrice) ?? lowestVariantPrice ?? '0';
  const candidateCompare =
    toDecimalString(raw.pricing?.mrp) ?? matchingCompareAt;
  const compareAtPrice =
    candidateCompare && compareDecimalStrings(candidateCompare, price) > 0
      ? candidateCompare
      : null;

  const primaryImg =
    raw.images?.find((img) => img.isPrimary) ?? raw.images?.[0] ?? null;
  const imageUrl = resolveMediaUrl(primaryImg?.url, { apiOrigin });

  const ratingNum =
    raw.averageRating !== null && raw.averageRating !== undefined
      ? Number(raw.averageRating)
      : undefined;
  const hasRating = ratingNum !== undefined && Number.isFinite(ratingNum) && ratingNum > 0;
  const reviewCount =
    typeof raw.reviewCount === 'number' && raw.reviewCount > 0 ? raw.reviewCount : undefined;

  const hasVariantStock =
    activeVariants.length > 0 &&
    activeVariants.some((v) => v.stock === undefined || v.stock > 0);
  const inStock = raw.variants ? hasVariantStock : true;

  return {
    id: raw.id,
    name: raw.name,
    slug: raw.slug,
    imageUrl,
    imageAlt: primaryImg?.altText || raw.name,
    price,
    compareAtPrice,
    rating: hasRating ? ratingNum : undefined,
    reviewCount,
    inStock,
    isSale: compareAtPrice !== null || Boolean(raw.specialOffer),
  };
}

/**
 * Recursively sorts merchandising sections by `displayOrder` ASC (Order 1 first),
 * breaking ties by `name` ASC. Returns a new sorted tree without mutating input.
 */
export function sortSectionsByDisplayOrder(sections: HomeSectionNode[]): HomeSectionNode[] {
  return [...sections]
    .sort((a, b) => {
      if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
      }
      return a.name.localeCompare(b.name);
    })
    .map((section) => ({
      ...section,
      children: section.children ? sortSectionsByDisplayOrder(section.children) : [],
    }));
}

/**
 * Flattens a sorted section tree in pre-order (parent followed by its ordered children)
 * so nested subsections render cleanly in order on the Home page.
 */
export function flattenOrderedSections(sections: HomeSectionNode[]): HomeSectionNode[] {
  const ordered = sortSectionsByDisplayOrder(sections);
  const result: HomeSectionNode[] = [];

  function visit(nodes: HomeSectionNode[]) {
    for (const node of nodes) {
      result.push(node);
      if (node.children && node.children.length > 0) {
        visit(node.children);
      }
    }
  }

  visit(ordered);
  return result;
}
