import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { getSectionProductsPage } from '@/features/catalog/api/catalog-api';
import {
  buildBreadcrumbJsonLd,
  buildSectionMetadata,
  serializeJsonLd,
} from '@/features/catalog/api/catalog-seo';
import { ListingView } from '@/features/catalog/components/listing-view';
import { parseListingParams } from '@/features/catalog/schemas/listing-params';

export const revalidate = 120;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const [{ slug }, rawSearchParams] = await Promise.all([params, searchParams]);
  const filters = parseListingParams(rawSearchParams);
  const data = await getSectionProductsPage(slug, 1);
  if (!data) return { title: 'Collection Not Found' };
  return buildSectionMetadata(data.section, { noIndex: filters.page > 1 });
}

export default async function SectionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, rawSearchParams] = await Promise.all([params, searchParams]);
  const filters = parseListingParams(rawSearchParams);
  const data = await getSectionProductsPage(slug, filters.page);

  if (!data) {
    notFound();
  }

  const basePath = `/sections/${encodeURIComponent(data.section.slug)}`;
  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: data.section.name },
  ];
  const breadcrumbJsonLd = serializeJsonLd(buildBreadcrumbJsonLd(breadcrumbItems));

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd }}
      />
      <Breadcrumbs items={breadcrumbItems} />

      <div className="space-y-2">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          {data.section.name}
        </h1>
        {data.section.description ? (
          <p className="max-w-2xl text-sm text-muted-foreground">{data.section.description}</p>
        ) : null}
      </div>

      <ListingView
        basePath={basePath}
        filters={filters}
        items={data.items}
        meta={data.meta}
        showFilters={false}
        emptyTitle="No products in this collection yet"
        emptyDescription="Check back soon for new additions to this collection."
      />
    </div>
  );
}
