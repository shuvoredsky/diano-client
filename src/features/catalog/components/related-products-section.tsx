import Link from 'next/link';
import { ProductCard } from '@/components/shared/product-card';
import { WishlistToggleButton } from '@/components/shared/wishlist-toggle-button';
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
      className="space-y-6 border-t border-border pt-10"
    >
      <div className="flex flex-col items-center space-y-1.5 text-center">
        <h2 className="font-display text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
          Related Products
        </h2>
        <div className="h-0.5 w-12 rounded-full bg-primary" aria-hidden="true" />
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {related.slice(0, 5).map((product) => {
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
      </div>
    </section>
  );
}
