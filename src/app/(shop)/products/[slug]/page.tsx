import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { ImageGallery } from '@/components/shared/image-gallery';
import { LazyOnView } from '@/components/shared/lazy-on-view';
import { sanitizeHtml } from '@/lib/validations/html-sanitizer';
import { SectionBoundary } from '@/components/shared/section-boundary';
import { ProductRowSkeleton, TextBlockSkeleton } from '@/components/shared/skeletons';
import { getCachedCategories } from '@/lib/api/shell-data';
import {
  getProductBySlug,
  getProductReviews,
  getStaticProductSlugs,
} from '@/features/catalog/api/catalog-api';
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  buildProductMetadata,
  serializeJsonLd,
} from '@/features/catalog/api/catalog-seo';
import { findCategoryTrailById } from '@/features/catalog/api/category-resolver';
import { ProductPurchasePanel } from '@/features/catalog/components/product-purchase-panel';
import { ProductReviewsSection } from '@/features/catalog/components/product-reviews-section';
import { RelatedProductsSection } from '@/features/catalog/components/related-products-section';

export const revalidate = 120;
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: 'Product Not Found' };
  return buildProductMetadata(product);
}

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  const slugs = await getStaticProductSlugs(20);
  return slugs.map((slug) => ({ slug }));
}

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, rawSearch, categoriesTree] = await Promise.all([
    params,
    searchParams,
    getCachedCategories(),
  ]);

  const [product, reviewsInitial] = await Promise.all([
    getProductBySlug(slug),
    getProductReviews(slug, 1, 1),
  ]);
  if (!product) {
    notFound();
  }

  const rawReviewsPage = Array.isArray(rawSearch.reviewsPage)
    ? rawSearch.reviewsPage[0]
    : rawSearch.reviewsPage;
  const parsedPage = rawReviewsPage ? Number.parseInt(rawReviewsPage, 10) : 1;
  const reviewsPage = Number.isSafeInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const categoryTrail = findCategoryTrailById(categoriesTree, product.categoryId);
  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    ...categoryTrail.map((c) => ({ label: c.name, href: c.href })),
    { label: product.name },
  ];

  const galleryImages = product.images.map((img) => ({
    id: img.id,
    url: img.url,
    alt: img.altText || product.name,
  }));

  const specEntries = Object.entries(product.specifications ?? {}).filter(
    ([, val]) => val !== null && val !== undefined && String(val).trim() !== ''
  );

  const productJsonLd = serializeJsonLd(buildProductJsonLd(product, reviewsInitial.summary));
  const breadcrumbJsonLd = serializeJsonLd(buildBreadcrumbJsonLd(breadcrumbItems));

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-6 sm:py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: productJsonLd }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd }}
      />
      <Breadcrumbs items={breadcrumbItems} />

      {/* Main 2-column PDP layout */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-12">
        <ImageGallery images={galleryImages} productName={product.name} />
        <ProductPurchasePanel product={product} />
      </div>

      {/* Sanitized Description & Specifications */}
      <section aria-label="Product details" className="grid grid-cols-1 gap-8 border-t border-border pt-8 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <h2 className="font-display text-xl font-bold text-foreground">Description</h2>
          <div
            className="prose prose-sm max-w-none text-muted-foreground dark:prose-invert"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(product.description) }}
          />
        </div>

        {specEntries.length > 0 ? (
          <div className="space-y-3">
            <h2 className="font-display text-xl font-bold text-foreground">Specifications</h2>
            <dl className="divide-y divide-border rounded-2xl border border-border bg-card">
              {specEntries.map(([key, val]) => (
                <div key={key} className="grid grid-cols-2 gap-2 px-4 py-3 text-sm">
                  <dt className="font-medium text-muted-foreground capitalize">
                    {key.replace(/[_-]+/g, ' ')}
                  </dt>
                  <dd className="font-semibold text-foreground">{String(val)}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </section>

      {/* Reviews (Streaming SSR with pagination) */}
      <SectionBoundary fallback={<TextBlockSkeleton />} errorTitle="Reviews unavailable">
        <ProductReviewsSection slug={product.slug} reviewsPage={reviewsPage} />
      </SectionBoundary>

      {/* Related Products (Lazy mounted below the fold) */}
      <LazyOnView fallback={<ProductRowSkeleton />}>
        <SectionBoundary fallback={<ProductRowSkeleton />} errorTitle="Related products unavailable">
          <RelatedProductsSection slug={product.slug} />
        </SectionBoundary>
      </LazyOnView>
    </div>
  );
}
