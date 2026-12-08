import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { SectionBoundary } from '@/components/shared/section-boundary';
import { getCachedCategories } from '@/lib/api/shell-data';
import { buildCloudinaryUrl, IMAGE_BLUR_PLACEHOLDER } from '@/lib/media/cloudinary';
import { isSafeUrl } from '@/lib/validations/link-safety';
import {
  getCatalogProducts,
  getCategoryTopBanners,
} from '@/features/catalog/api/catalog-api';
import { resolveCategoryPath } from '@/features/catalog/api/category-resolver';
import { ListingSkeleton } from '@/features/catalog/components/listing-skeleton';
import { ListingView } from '@/features/catalog/components/listing-view';
import {
  buildBreadcrumbJsonLd,
  buildCategoryMetadata,
  serializeJsonLd,
} from '@/features/catalog/api/catalog-seo';
import {
  hasActiveListingFilters,
  parseListingParams,
  type ListingFilterState,
} from '@/features/catalog/schemas/listing-params';

export const revalidate = 60;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const [{ slug }, rawSearchParams, categoriesTree] = await Promise.all([
    params,
    searchParams,
    getCachedCategories(),
  ]);
  const resolved = resolveCategoryPath(categoriesTree, slug);
  if (!resolved) return { title: 'Category Not Found' };
  const filters = parseListingParams(rawSearchParams);
  return buildCategoryMetadata(resolved, {
    noIndex: hasActiveListingFilters(filters) || filters.page > 1,
  });
}

async function CategoryProductsStream({
  categoryId,
  canonicalPath,
  filters,
}: {
  categoryId: string;
  canonicalPath: string;
  filters: ListingFilterState;
}) {
  const result = await getCatalogProducts({ categoryId, filters });
  return (
    <ListingView
      basePath={canonicalPath}
      filters={filters}
      items={result.items}
      meta={result.meta}
    />
  );
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, rawSearchParams, categoriesTree, topBanners] = await Promise.all([
    params,
    searchParams,
    getCachedCategories(),
    getCategoryTopBanners(),
  ]);

  const resolved = resolveCategoryPath(categoriesTree, slug);
  if (!resolved) {
    notFound();
  }

  const filters = parseListingParams(rawSearchParams);
  const topBanner = topBanners[0];
  const safeBannerLink = topBanner && isSafeUrl(topBanner.linkUrl) ? topBanner.linkUrl!.trim() : null;

  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    ...resolved.trail.map((item, idx) =>
      idx === resolved.trail.length - 1
        ? { label: item.name }
        : { label: item.name, href: item.href }
    ),
  ];

  const breadcrumbJsonLd = serializeJsonLd(buildBreadcrumbJsonLd(breadcrumbItems));

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd }}
      />
      <Breadcrumbs items={breadcrumbItems} />

      {/* Optional CATEGORY_TOP Banner */}
      {topBanner ? (
        <div className="relative aspect-[21/6] overflow-hidden rounded-2xl border border-border bg-mint/40 dark:ring-1 dark:ring-white/10">
          <Image
            src={buildCloudinaryUrl(topBanner.desktopImage, { width: 1280 })}
            alt={topBanner.altText || topBanner.title}
            fill
            priority
            placeholder="blur"
            blurDataURL={IMAGE_BLUR_PLACEHOLDER}
            sizes="(max-width: 768px) 100vw, 1280px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0e221b]/80 via-[#0e221b]/40 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-center px-6 sm:px-10">
            <p className="font-display text-xl font-extrabold text-white sm:text-2xl">
              {topBanner.title}
            </p>
            {topBanner.subtitle ? (
              <p className="mt-1 max-w-md text-xs text-white/90 sm:text-sm">
                {topBanner.subtitle}
              </p>
            ) : null}
            {safeBannerLink ? (
              <div className="mt-3">
                <Link
                  href={safeBannerLink}
                  className="inline-flex h-9 items-center rounded-lg bg-forest px-4 text-xs font-semibold text-white hover:bg-forest/90"
                >
                  {topBanner.ctaText || 'Explore'}
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Category Heading & Subcategory Chips */}
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          {resolved.node.name}
        </h1>

        {resolved.children.length > 0 ? (
          <nav aria-label="Subcategories" className="flex flex-wrap gap-2">
            {resolved.children.map((child) => (
              <Link
                key={child.id}
                href={`${resolved.canonicalPath}/${encodeURIComponent(child.slug)}`}
                className="inline-flex h-9 items-center rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors hover:border-forest hover:bg-mint hover:text-forest sm:text-sm"
              >
                {child.name}
              </Link>
            ))}
          </nav>
        ) : null}
      </div>

      {/* Streaming Product Listing */}
      <SectionBoundary
        fallback={<ListingSkeleton count={8} />}
        errorTitle={`Unable to load products in ${resolved.node.name}`}
      >
        <CategoryProductsStream
          categoryId={resolved.node.id}
          canonicalPath={resolved.canonicalPath}
          filters={filters}
        />
      </SectionBoundary>
    </div>
  );
}
