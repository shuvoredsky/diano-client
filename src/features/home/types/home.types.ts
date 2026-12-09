export interface HomeBanner {
  id: string;
  placement: 'HOME_HERO' | 'HOME_SECONDARY' | 'CATEGORY_TOP' | 'ANNOUNCEMENT_BAR' | 'POPUP';
  title: string;
  subtitle?: string | null;
  desktopImage: string;
  mobileImage?: string | null;
  altText?: string | null;
  linkUrl?: string | null;
  ctaText?: string | null;
  sortOrder?: number;
}

export interface HomeSectionNode {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
  displayOrder: number;
  depth?: number;
  productCount?: number;
  children?: HomeSectionNode[];
}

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

export interface FeaturedProductVariantRaw {
  id: string;
  price: string | number;
  compareAtPrice?: string | number | null;
  isActive?: boolean;
  stock?: number;
}

export interface FeaturedProductImageRaw {
  url: string;
  altText?: string | null;
  isPrimary?: boolean;
}

export interface FeaturedProductRaw {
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
  variants?: FeaturedProductVariantRaw[];
  images?: FeaturedProductImageRaw[];
}

export interface FlashSaleItemRaw {
  id: string;
  flashSaleId: string;
  variantId: string;
  discountPrice: string;
  stockLimit: number;
  soldCount: number;
}

export interface FlashSaleRaw {
  id: string;
  title: string;
  description?: string | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  items?: FlashSaleItemRaw[];
}

export interface HomeProductCardModel {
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
