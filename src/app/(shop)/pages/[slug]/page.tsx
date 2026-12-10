import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FileText } from 'lucide-react';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { DateText } from '@/components/shared/date-text';
import { EmptyState } from '@/components/shared/empty-state';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/features/catalog/api/catalog-seo';
import { getPublicPageBySlug } from '@/features/cms/api/cms-api';
import { CmsBlocksRenderer } from '@/features/cms/components/cms-blocks-renderer';

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPublicPageBySlug(slug);
  if (!page) {
    return { title: 'Page Not Found', robots: { index: false, follow: false } };
  }
  return {
    title: page.seoTitle || page.title,
    description: page.seoDescription || `${page.title} — DIANO`,
    alternates: { canonical: `/pages/${encodeURIComponent(page.slug)}` },
  };
}

export default async function CmsStaticPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await getPublicPageBySlug(slug);

  if (!page) {
    notFound();
  }

  const breadcrumbs = [{ label: 'Home', href: '/' }, { label: page.title }];
  const breadcrumbJsonLd = serializeJsonLd(buildBreadcrumbJsonLd(breadcrumbs));
  const hasContent =
    (page.blocks && page.blocks.length > 0) || Boolean(page.content && page.content.trim());

  return (
    <article
      data-testid="cms-page"
      className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-10"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd }}
      />
      <Breadcrumbs items={breadcrumbs} />

      <header className="space-y-2 border-b border-border pb-5">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground">
          {page.title}
        </h1>
        {page.updatedAt ? (
          <p className="text-xs text-muted-foreground">
            Last updated: <DateText date={page.updatedAt} />
          </p>
        ) : null}
      </header>

      {hasContent ? (
        <CmsBlocksRenderer blocks={page.blocks} htmlContent={page.content} />
      ) : (
        <EmptyState
          icon={<FileText className="h-6 w-6" aria-hidden="true" />}
          title="Content coming soon"
          description="This page has been published without body content yet."
          action={
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              Return Home
            </Link>
          }
        />
      )}
    </article>
  );
}
