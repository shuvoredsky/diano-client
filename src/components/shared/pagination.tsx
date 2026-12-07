import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  basePath: string;
  searchParams?: Record<string, string | undefined>;
  className?: string;
}

function buildPageHref(
  basePath: string,
  page: number,
  searchParams?: Record<string, string | undefined>
): string {
  const params = new URLSearchParams();
  if (searchParams) {
    for (const [key, val] of Object.entries(searchParams)) {
      if (val !== undefined && val !== '' && key !== 'page') {
        params.set(key, val);
      }
    }
  }
  if (page > 1) {
    params.set('page', String(page));
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function Pagination({
  currentPage,
  totalPages,
  basePath,
  searchParams,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const clampedCurrent = Math.max(1, Math.min(totalPages, currentPage));
  const pages: number[] = [];
  const start = Math.max(1, clampedCurrent - 2);
  const end = Math.min(totalPages, clampedCurrent + 2);
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }

  return (
    <nav aria-label="Pagination" className={cn('flex items-center justify-center gap-1.5', className)}>
      {clampedCurrent > 1 ? (
        <Link
          href={buildPageHref(basePath, clampedCurrent - 1, searchParams)}
          aria-label="Previous page"
          className="inline-flex h-10 min-w-10 items-center justify-center rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-mint"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className="inline-flex h-10 min-w-10 items-center justify-center rounded-xl border border-border bg-muted/40 px-3 text-sm text-muted-foreground opacity-50"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </span>
      )}

      {pages.map((p) => {
        const isCurrent = p === clampedCurrent;
        return (
          <Link
            key={p}
            href={buildPageHref(basePath, p, searchParams)}
            aria-current={isCurrent ? 'page' : undefined}
            className={cn(
              'inline-flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-sm font-semibold tabular-nums transition-colors',
              isCurrent
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-foreground hover:bg-mint'
            )}
          >
            {p}
          </Link>
        );
      })}

      {clampedCurrent < totalPages ? (
        <Link
          href={buildPageHref(basePath, clampedCurrent + 1, searchParams)}
          aria-label="Next page"
          className="inline-flex h-10 min-w-10 items-center justify-center rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-mint"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className="inline-flex h-10 min-w-10 items-center justify-center rounded-xl border border-border bg-muted/40 px-3 text-sm text-muted-foreground opacity-50"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
