import type { CategoryNode } from '@/lib/api/shell-data';
import type { ProductCardModel } from '@/lib/mappers/product-card-mapper';

export interface CatalogVariant {
  id: string;
  name: string;
  sku: string;
  barcode?: string | null;
  price: string;
  compareAtPrice: string | null;
  attributes: Record<string, unknown>;
  isActive: boolean;
  stock?: number;
}

export interface CatalogProductImage {
  id: string;
  slot?: 'THUMBNAIL' | 'BACKVIEW' | 'GALLERY';
  url: string;
  altText?: string | null;
  isPrimary?: boolean;
  sortOrder?: number;
  variantId?: string | null;
}

export interface CatalogProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription?: string | null;
  categoryId: string;
  category?: {
    id: string;
    name: string;
    slug: string;
  };
  freeShipping?: boolean;
  specialOffer?: boolean;
  inventoryType?: 'READY_STOCK' | 'PRE_ORDER' | 'MADE_TO_ORDER';
  specifications?: Record<string, unknown>;
  pricing?: {
    mrp?: string;
    sellingPrice?: string;
    discountType?: 'NONE' | 'PERCENTAGE' | 'FIXED';
    discountValue?: string;
  };
  metaTitle?: string | null;
  metaDescription?: string | null;
  variants: CatalogVariant[];
  images: CatalogProductImage[];
  tags?: string[];
}

export interface CatalogPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CatalogProductListResult {
  items: ProductCardModel[];
  meta: CatalogPaginationMeta;
}

export interface ProductReviewItem {
  id: string;
  rating: number;
  title: string | null;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string;
    avatarUrl?: string | null;
  };
  images?: Array<{ id: string; url: string }>;
}

export interface ProductRatingSummary {
  averageRating: number;
  totalReviews: number;
  distribution: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
  };
}

export interface ProductReviewsResult {
  summary: ProductRatingSummary;
  items: ProductReviewItem[];
  meta: CatalogPaginationMeta;
}

export interface SectionDetailResult {
  section: {
    id: string;
    name: string;
    slug: string;
    description?: string | null;
  };
  items: ProductCardModel[];
  meta: CatalogPaginationMeta;
}

export interface ResolvedCategoryPath {
  node: CategoryNode;
  trail: Array<{ id: string; name: string; slug: string; href: string }>;
  children: CategoryNode[];
  canonicalPath: string;
}

export interface CategoryTopBanner {
  id: string;
  title: string;
  subtitle?: string | null;
  desktopImage: string;
  altText?: string | null;
  linkUrl?: string | null;
  ctaText?: string | null;
}
