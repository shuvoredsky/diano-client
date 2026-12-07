'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { ProductCard } from '@/components/shared/product-card';
import { ProductRowSkeleton } from '@/components/shared/skeletons';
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
        const loginReturnHref = `/login?returnTo=${encodeURIComponent(productHref)}`;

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
              <Link
                href={loginReturnHref}
                prefetch={false}
                aria-label={`Sign in to save ${product.name} to wishlist`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-card/90 text-foreground shadow-xs backdrop-blur-xs transition-colors hover:bg-mint hover:text-forest"
              >
                <Heart className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
            quickAddSlot={
              <Link
                href={productHref}
                prefetch={false}
                className="inline-flex h-8 shrink-0 items-center rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-forest hover:bg-mint hover:text-forest"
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
