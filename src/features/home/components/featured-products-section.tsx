import { SectionHeader } from '@/components/shared/section-header';
import { getFeaturedProducts } from '../api/home-api';
import { HomeProductRow } from './home-product-row';

export async function FeaturedProductsSection() {
  const products = await getFeaturedProducts(10);
  if (products.length === 0) return null;

  return (
    <section
      aria-label="Featured products"
      data-testid="home-featured-products"
      className="mx-auto w-full max-w-7xl space-y-4 px-4 py-6 sm:px-6"
    >
      <SectionHeader
        title="Featured Picks"
        subtitle="Curated customer favorites"
        viewAllHref="/search"
        viewAllLabel="View all"
      />
      <HomeProductRow ariaLabel="Featured products" products={products} />
    </section>
  );
}
