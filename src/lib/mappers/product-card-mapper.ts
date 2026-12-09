import { compareDecimal, normalizeDecimalString } from '@/lib/format/decimal';
import { resolveMediaUrl } from '@/lib/media/resolve-media-url';

export interface SectionProductRaw {
  id: string;
  name: string;
  slug: string;
  shortDescription?: string | null;
  primaryImage?: string | null;
  images?: string[];
  price: string | number;
  mrp?: string | number | null;
  discountType?: 'NONE' | 'PERCENTAGE' | 'FIXED' | null;
  discountValue?: string | number | null;
  freeShipping?: boolean;
  isFeatured?: boolean;
  averageRating?: string | number | null;
  reviewCount?: number | null;
  variantsCount?: number;
}

export interface ApiProductVariantRaw {
  id: string;
  price: string | number;
  compareAtPrice?: string | number | null;
  isActive?: boolean;
  stock?: number;
}

export interface ApiProductImageRaw {
  url: string;
  altText?: string | null;
  isPrimary?: boolean;
}

export interface ApiProductListItemRaw {
  id: string;
  name: string;
  slug: string;
  shortDescription?: string | null;
  isFeatured?: boolean;
  specialOffer?: boolean;
  averageRating?: string | number | null;
  reviewCount?: number | null;
  pricing?: {
    mrp?: string;
    sellingPrice?: string;
    discountType?: 'NONE' | 'PERCENTAGE' | 'FIXED';
    discountValue?: string;
  };
  variants?: ApiProductVariantRaw[];
  images?: ApiProductImageRaw[];
}

export interface ProductCardModel {
  id: string;
  name: string;
  slug: string;
  defaultVariantId?: string | null;
  imageUrl: string | null;
  imageAlt: string;
  price: string;
  compareAtPrice: string | null;
  rating?: number;
  reviewCount?: number;
  inStock: boolean;
  isSale: boolean;
}

/**
 * Maps a product item returned by `GET /api/v1/public/sections/:slug/products`
 * into canonical `ProductCard` props using pure Decimal string comparisons.
 */
export function mapSectionProductToCard(
  raw: SectionProductRaw,
  apiOrigin?: string
): ProductCardModel {
  const price = normalizeDecimalString(raw.price) ?? '0';
  const rawMrp = normalizeDecimalString(raw.mrp);
  const compareAtPrice = rawMrp && compareDecimal(rawMrp, price) === 1 ? rawMrp : null;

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
    defaultVariantId: null,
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
 * Maps a `PublicProductDto` returned by `GET /api/v1/products`, `GET /api/v1/products/featured`,
 * or `GET /api/v1/products/:slug/related` into canonical `ProductCard` props.
 */
export function mapApiProductToCard(
  raw: ApiProductListItemRaw,
  apiOrigin?: string
): ProductCardModel {
  const activeVariants = (raw.variants ?? []).filter((v) => v.isActive !== false);

  let lowestVariantPrice: string | null = null;
  let matchingCompareAt: string | null = null;

  for (const variant of activeVariants) {
    const vPrice = normalizeDecimalString(variant.price);
    if (!vPrice) continue;
    if (lowestVariantPrice === null || compareDecimal(vPrice, lowestVariantPrice) === -1) {
      lowestVariantPrice = vPrice;
      matchingCompareAt = normalizeDecimalString(variant.compareAtPrice);
    }
  }

  const price = normalizeDecimalString(raw.pricing?.sellingPrice) ?? lowestVariantPrice ?? '0';
  const candidateCompare = normalizeDecimalString(raw.pricing?.mrp) ?? matchingCompareAt;
  const compareAtPrice =
    candidateCompare && compareDecimal(candidateCompare, price) === 1 ? candidateCompare : null;

  const primaryImg = raw.images?.find((img) => img.isPrimary) ?? raw.images?.[0] ?? null;
  const imageUrl = resolveMediaUrl(primaryImg?.url, { apiOrigin });

  const ratingNum =
    raw.averageRating !== null && raw.averageRating !== undefined
      ? Number(raw.averageRating)
      : undefined;
  const hasRating = ratingNum !== undefined && Number.isFinite(ratingNum) && ratingNum > 0;
  const reviewCount =
    typeof raw.reviewCount === 'number' && raw.reviewCount > 0 ? raw.reviewCount : undefined;

  const hasVariantStock =
    activeVariants.length > 0 && activeVariants.some((v) => v.stock === undefined || v.stock > 0);
  const inStock = raw.variants ? hasVariantStock : true;

  return {
    id: raw.id,
    name: raw.name,
    slug: raw.slug,
    defaultVariantId: activeVariants[0]?.id ?? null,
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
