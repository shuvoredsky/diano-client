'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ProductCard } from '@/components/shared/product-card';
import { ProductRowSkeleton } from '@/components/shared/skeletons';
import { WishlistToggleButton } from '@/components/shared/wishlist-toggle-button';
import type { HomeProductCardModel } from '../types/home.types';

const ProductCarousel = dynamic(
  () => import('@/components/shared/product-carousel').then((mod) => mod.ProductCarousel),
  {
    loading: () => <ProductRowSkeleton />,
  }
);

export interface HomeProductRowProps {
  ariaLabel: string;
  products: HomeProductCardModel[];
}

export function HomeProductRow({ ariaLabel, products }: HomeProductRowProps) {
  if (products.length === 0) return null;

  return (
    <ProductCarousel ariaLabel={ariaLabel}>
      {products.map((product) => {
        const productHref = `/products/${encodeURIComponent(product.slug)}`;

        return (
          <ProductCard
            key={product.id}
            name={product.name}
            slug={product.slug}
            imageUrl={product.imageUrl}
            imageAlt={product.imageAlt}
            price={product.price}
            compareAtPrice={product.compareAtPrice}
            rating={product.rating}
            reviewCount={product.reviewCount}
            inStock={product.inStock}
            isSale={product.isSale}
            wishlistSlot={
              <WishlistToggleButton
                variantId={product.defaultVariantId}
                productId={product.id}
                productSlug={product.slug}
                productName={product.name}
                price={product.price}
              />
            }
            quickAddSlot={
              <Link
                href={productHref}
                className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-primary/10 px-3 text-xs font-semibold text-forest transition-colors hover:bg-primary hover:text-primary-foreground dark:bg-primary/15 dark:text-primary dark:hover:bg-primary dark:hover:text-primary-foreground"
              >
                View details
              </Link>
            }
          />
        );
      })}
    </ProductCarousel>
  );
}
