'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Star } from 'lucide-react';
import { z } from 'zod';
import { isApiClientError } from '@/lib/api/api-error';
import { api } from '@/lib/api/browser-client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { useStorefrontAuth } from '@/lib/auth/storefront-auth';
import { cn } from '@/lib/utils';

export const reviewSubmitSchema = z.object({
  rating: z.number().int().min(1, 'Please select a star rating').max(5),
  title: z.string().trim().max(150, 'Title cannot exceed 150 characters').optional(),
  comment: z
    .string()
    .trim()
    .min(3, 'Review comment must be at least 3 characters')
    .max(2000, 'Review comment cannot exceed 2000 characters'),
});

export type ReviewSubmitValues = z.infer<typeof reviewSubmitSchema>;

export function ReviewSubmitForm({ slug }: { slug: string }) {
  const router = useRouter();
  const { isAuthenticated } = useStorefrontAuth();
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [selectedRating, setSelectedRating] = useState(5);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReviewSubmitValues>({
    resolver: zodResolver(reviewSubmitSchema),
    defaultValues: { rating: 5, title: '', comment: '' },
  });

  const returnHref = `/login?returnTo=${encodeURIComponent(`/products/${slug}#reviews`)}`;

  if (!isAuthenticated) {
    return (
      <div className="rounded-2xl border border-border bg-card p-5">
        <p className="text-sm text-muted-foreground">
          Purchased this item? Sign in to share your verified review.
        </p>
        <Link
          href={returnHref}
          data-testid="review-login-cta"
          className="mt-3 inline-flex h-10 items-center rounded-xl bg-forest px-4 text-sm font-semibold text-white hover:bg-forest/90"
        >
          Log in to review
        </Link>
      </div>
    );
  }

  async function onSubmit(values: ReviewSubmitValues) {
    setServerError(null);
    setSubmittedNotice(false);
    try {
      await api.post(API_ENDPOINTS.CATALOG.PRODUCT_REVIEWS(slug), {
        rating: values.rating,
        title: values.title?.trim() || undefined,
        comment: values.comment,
      });
      reset({ rating: 5, title: '', comment: '' });
      setSelectedRating(5);
      setSubmittedNotice(true);
      router.refresh();
    } catch (err) {
      if (isApiClientError(err)) {
        setServerError(err.message);
      } else {
        setServerError('Unable to submit review right now.');
      }
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5" data-testid="review-submit-card">
      <h3 className="font-display text-base font-bold text-foreground">Write a review</h3>

      {submittedNotice ? (
        <div
          role="status"
          data-testid="review-moderation-notice"
          className="mt-3 flex items-start gap-2 rounded-xl bg-mint p-3.5 text-sm text-mint-foreground"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>Thank you! Your review has been submitted and will appear after moderation.</p>
        </div>
      ) : null}

      {serverError ? (
        <div
          role="alert"
          data-testid="review-submit-error"
          className="mt-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive"
        >
          {serverError}
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4" noValidate>
        <div className="space-y-1.5">
          <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Rating
          </span>
          <div role="radiogroup" aria-label="Star rating" className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={selectedRating === star}
                aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
                onClick={() => {
                  setSelectedRating(star);
                  setValue('rating', star, { shouldValidate: true });
                }}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-mint"
              >
                <Star
                  className={cn(
                    'h-5 w-5',
                    star <= selectedRating
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-muted-foreground/40'
                  )}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
          {errors.rating ? <p className="text-xs text-destructive">{errors.rating.message}</p> : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="review-title" className="text-sm font-medium text-foreground">
            Title <span className="text-xs text-muted-foreground">(optional)</span>
          </label>
          <input
            id="review-title"
            type="text"
            maxLength={150}
            {...register('title')}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:border-forest focus:outline-none"
          />
          {errors.title ? <p className="text-xs text-destructive">{errors.title.message}</p> : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="review-comment" className="text-sm font-medium text-foreground">
            Your review
          </label>
          <textarea
            id="review-comment"
            rows={3}
            {...register('comment')}
            className="w-full rounded-xl border border-input bg-background p-3 text-sm text-foreground focus:border-forest focus:outline-none"
          />
          {errors.comment ? (
            <p className="text-xs text-destructive">{errors.comment.message}</p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          data-testid="review-submit-btn"
          className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-forest px-5 text-sm font-semibold text-white hover:bg-forest/90 disabled:opacity-60"
        >
          {isSubmitting ? 'Submitting...' : 'Submit review'}
        </button>
      </form>
    </div>
  );
}
