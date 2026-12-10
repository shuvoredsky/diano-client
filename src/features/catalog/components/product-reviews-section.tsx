import Link from 'next/link';
import { MessageSquare, CheckCircle2 } from 'lucide-react';
import { DateText } from '@/components/shared/date-text';
import { EmptyState } from '@/components/shared/empty-state';
import { Rating } from '@/components/shared/rating';
import { getProductReviews } from '../api/catalog-api';
import { ReviewSubmitLoader } from './review-submit-loader';

export interface ProductReviewsSectionProps {
  slug: string;
  reviewsPage: number;
}

export async function ProductReviewsSection({
  slug,
  reviewsPage,
}: ProductReviewsSectionProps) {
  const data = await getProductReviews(slug, reviewsPage, 5);
  const { summary, items, meta } = data;
  const basePath = `/products/${encodeURIComponent(slug)}`;

  return (
    <section
      id="reviews"
      aria-label="Customer reviews"
      data-testid="pdp-reviews-section"
      className="space-y-6 border-t border-border pt-10"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-foreground">Customer Reviews</h2>
          {summary.totalReviews > 0 ? (
            <div className="flex items-center gap-2">
              <Rating value={summary.averageRating} count={summary.totalReviews} size="md" />
              <span className="text-sm font-semibold text-foreground">
                {summary.averageRating.toFixed(1)} out of 5
              </span>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No verified reviews yet.</p>
          )}
        </div>
      </div>

      <ReviewSubmitLoader slug={slug} />

      {items.length > 0 ? (
        <div className="space-y-4">
          {items.map((review) => (
            <article
              key={review.id}
              data-testid="pdp-review-item"
              className="rounded-2xl border border-border bg-card p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Rating value={review.rating} size="sm" />
                  <span className="text-sm font-semibold text-foreground">{review.user.name}</span>
                  {review.isVerifiedPurchase ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-mint px-2 py-0.5 text-[11px] font-semibold text-mint-foreground">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      Verified
                    </span>
                  ) : null}
                </div>
                <DateText date={review.createdAt} className="text-xs text-muted-foreground" />
              </div>

              {review.title ? (
                <h3 className="mt-2 text-sm font-bold text-foreground">{review.title}</h3>
              ) : null}
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{review.comment}</p>
            </article>
          ))}

          {meta.totalPages > 1 ? (
            <nav aria-label="Reviews pagination" className="flex items-center justify-center gap-2 pt-2">
              {meta.page > 1 ? (
                <Link
                  href={`${basePath}?reviewsPage=${meta.page - 1}#reviews`}
                  className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-mint"
                >
                  Previous reviews
                </Link>
              ) : null}
              <span className="text-xs text-muted-foreground">
                Page {meta.page} of {meta.totalPages}
              </span>
              {meta.page < meta.totalPages ? (
                <Link
                  href={`${basePath}?reviewsPage=${meta.page + 1}#reviews`}
                  data-testid="reviews-next-page"
                  className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-mint"
                >
                  Next reviews
                </Link>
              ) : null}
            </nav>
          ) : null}
        </div>
      ) : (
        <EmptyState
          icon={<MessageSquare className="h-5 w-5" aria-hidden="true" />}
          title="No reviews yet"
          description="Verified customer reviews will appear here once buyers share their feedback."
        />
      )}
    </section>
  );
}
