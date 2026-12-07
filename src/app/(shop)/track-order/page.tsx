import type { Metadata } from 'next';
import Link from 'next/link';
import { PackageSearch } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';

export const metadata: Metadata = {
  title: 'Track Order',
};

export default function TrackOrderPage() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <EmptyState
        icon={<PackageSearch className="h-6 w-6" aria-hidden="true" />}
        title="Order tracking is coming next"
        description="Public order lookup by order number and phone/email will be enabled in the Orders phase."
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
