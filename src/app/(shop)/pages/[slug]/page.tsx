import type { Metadata } from 'next';
import Link from 'next/link';
import { FileText } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';

export const metadata: Metadata = {
  title: 'Information Page',
};

export default async function CmsPagePlaceholder({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <EmptyState
        icon={<FileText className="h-6 w-6" aria-hidden="true" />}
        title={`Page: ${decodeURIComponent(slug)}`}
        description="Dynamic CMS page rendering will be connected in Phase 3."
        action={
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-lg bg-forest px-4 text-sm font-semibold text-white transition-colors hover:bg-forest/90"
          >
            Return home
          </Link>
        }
      />
    </section>
  );
}
