import type { Metadata } from 'next';
import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { LazyOnView } from '@/components/shared/lazy-on-view';
import { SectionBoundary } from '@/components/shared/section-boundary';
import {
  BannerSkeleton,
  CategoryStripSkeleton,
  ProductRowSkeleton,
} from '@/components/shared/skeletons';
import { getCachedCategories, getCachedSiteConfig } from '@/lib/api/shell-data';
import {
  getActiveFlashSales,
  getFeaturedProducts,
  getHomeBanners,
  getPublicSections,
} from '@/features/home/api/home-api';
import { flattenOrderedSections } from '@/features/home/api/map-product';
import {
  buildHomeJsonLd,
  buildHomeMetadata,
  serializeJsonLd,
} from '@/features/home/api/home-seo';
import { HeroSection } from '@/features/home/components/hero-section';
import { CategoryStripSection } from '@/features/home/components/category-strip-section';
import { FlashSaleSection } from '@/features/home/components/flash-sale-section';
import { DynamicSectionBlock } from '@/features/home/components/dynamic-section-block';
import { SecondaryBannersSection } from '@/features/home/components/secondary-banners-section';
import { FeaturedProductsSection } from '@/features/home/components/featured-products-section';

export const revalidate = 120;

export async function generateMetadata(): Promise<Metadata> {
  const siteConfig = await getCachedSiteConfig();
  return buildHomeMetadata(siteConfig);
}

export default async function HomePage() {
  const [siteConfig, heroBanners, categories, sections, flashSales, featured] = await Promise.all([
    getCachedSiteConfig(),
    getHomeBanners('HOME_HERO'),
    getCachedCategories(),
    getPublicSections(),
    getActiveFlashSales(),
    getFeaturedProducts(10),
  ]);

  const orderedSections = flattenOrderedSections(sections);
  const storeName = siteConfig.storeName || 'DIANO';
  const jsonLdScript = serializeJsonLd(buildHomeJsonLd(siteConfig));

  const hasAnyContent =
    heroBanners.length > 0 ||
    categories.length > 0 ||
    orderedSections.length > 0 ||
    flashSales.length > 0 ||
    featured.length > 0;

  if (!hasAnyContent) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6" data-testid="home-empty-state">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdScript }}
        />
        <h1 className="sr-only">{storeName}</h1>
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" aria-hidden="true" />}
          title={`Welcome to ${storeName}`}
          description="New collections and curated products are being prepared. Check back soon or explore our catalog."
          action={
            <Link
              href="/search"
              className="inline-flex h-10 items-center rounded-lg bg-forest px-5 text-sm font-semibold text-white transition-colors hover:bg-forest/90"
            >
              Browse catalog
            </Link>
          }
        />
      </section>
    );
  }

  return (
    <div className="pb-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript }}
      />
      <h1 className="sr-only">{storeName}</h1>

      {/* 1. Hero Banner Carousel (LCP priority on slide 0) */}
      <SectionBoundary fallback={<BannerSkeleton />} errorTitle="Promotions unavailable">
        <HeroSection />
      </SectionBoundary>

      {/* 2. Circular Category Strip (reuses shell cached categories) */}
      <SectionBoundary fallback={<CategoryStripSkeleton />} errorTitle="Categories unavailable">
        <CategoryStripSection />
      </SectionBoundary>

      {/* 3. Active Flash Sale Strip (client countdown verifies endsAt) */}
      <SectionBoundary fallback={null} errorTitle="Flash sale unavailable">
        <FlashSaleSection />
      </SectionBoundary>

      {/* 4. Dynamic Merchandising Sections ordered by displayOrder ASC */}
      {orderedSections.map((section, idx) => {
        const sectionBlock = (
          <SectionBoundary
            fallback={
              <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
                <ProductRowSkeleton />
              </div>
            }
            errorTitle={`Unable to load ${section.name}`}
          >
            <DynamicSectionBlock section={section} />
          </SectionBoundary>
        );

        const wrappedSection =
          idx < 2 ? (
            sectionBlock
          ) : (
            <LazyOnView
              fallback={
                <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
                  <ProductRowSkeleton />
                </div>
              }
            >
              {sectionBlock}
            </LazyOnView>
          );

        return (
          <div key={section.id}>
            {wrappedSection}
            {/* 5. Mid-page Secondary Banners after 2nd section */}
            {idx === 1 ? (
              <LazyOnView
                fallback={
                  <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
                    <BannerSkeleton />
                  </div>
                }
              >
                <SectionBoundary fallback={null} errorTitle="Highlights unavailable">
                  <SecondaryBannersSection />
                </SectionBoundary>
              </LazyOnView>
            ) : null}
          </div>
        );
      })}

      {/* If fewer than 2 sections exist, still render Secondary Banners if present */}
      {orderedSections.length < 2 ? (
        <SectionBoundary fallback={null} errorTitle="Highlights unavailable">
          <SecondaryBannersSection />
        </SectionBoundary>
      ) : null}

      {/* 6. Featured Products */}
      <LazyOnView
        fallback={
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
            <ProductRowSkeleton />
          </div>
        }
      >
        <SectionBoundary
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
              <ProductRowSkeleton />
            </div>
          }
          errorTitle="Featured products unavailable"
        >
          <FeaturedProductsSection />
        </SectionBoundary>
      </LazyOnView>
    </div>
  );
}
