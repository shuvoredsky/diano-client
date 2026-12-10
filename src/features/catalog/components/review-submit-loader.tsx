'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';

const ReviewSubmitForm = dynamic(
  () => import('./review-submit-form').then((mod) => mod.ReviewSubmitForm),
  {
    ssr: false,
    loading: () => <Skeleton className="h-36 w-full rounded-2xl" />,
  }
);

export function ReviewSubmitLoader({ slug }: { slug: string }) {
  return <ReviewSubmitForm slug={slug} />;
}

