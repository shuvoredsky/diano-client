import Link from 'next/link';
import { Heart } from 'lucide-react';
import { ProductCard } from '@/components/shared/product-card';
import { SectionHeader } from '@/components/shared/section-header';
import { getRelatedProducts } from '../api/catalog-api';

export interface RelatedProductsSectionProps {
  slug: string;
}

export async function RelatedProductsSection({ slug }: RelatedProductsSectionProps) {
  const related = await getRelatedProducts(slug);
  if (related.length === 0) return null;

  return (
    <section
      aria-label="Related products"
      data-testid="pdp-related-section"
      className="space-y-5 border-t border-border pt-10"
    >
      <SectionHeader title="You May Also Like" subtitle="Similar styles from DIANO" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {related.slice(0, 4).map((product) => {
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
                  className="inline-flex h-8 shrink-0 items-center rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-forest hover:bg-mint hover:text-forest"
                >
                  View details
                </Link>
              }
            />
          );
        })}
      </div>
    </section>
  );
}
