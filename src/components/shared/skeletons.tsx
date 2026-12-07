import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export function ProductCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl border border-border bg-card p-3',
        className
      )}
    >
      <Skeleton className="aspect-[3/4] w-full rounded-xl" />
      <div className="mt-3 space-y-2">
        <Skeleton className="h-3.5 w-3/4 rounded-md" />
        <Skeleton className="h-3 w-1/2 rounded-md" />
        <div className="flex items-center justify-between pt-1">
          <Skeleton className="h-4 w-20 rounded-md" />
          <Skeleton className="h-8 w-8 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function ProductRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-48 rounded-lg" />
        <Skeleton className="h-4 w-20 rounded-md" />
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: count }).map((_, idx) => (
          <ProductCardSkeleton key={idx} />
        ))}
      </div>
    </div>
  );
}

export function BannerSkeleton({ className }: { className?: string }) {
  return (
    <Skeleton
      aria-hidden="true"
      className={cn('aspect-[16/7] w-full rounded-2xl sm:aspect-[21/8]', className)}
    />
  );
}

export function CategoryStripSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="grid grid-cols-3 gap-3 sm:grid-cols-6">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex flex-col items-center gap-2">
          <Skeleton className="aspect-square w-full max-w-24 rounded-2xl" />
          <Skeleton className="h-3 w-16 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function TextBlockSkeleton({ lines = 4 }: { lines?: number }) {
  return (
    <div aria-hidden="true" className="space-y-2.5">
      <Skeleton className="h-6 w-1/3 rounded-lg" />
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={cn('h-4 rounded-md', idx === lines - 1 ? 'w-2/3' : 'w-full')}
        />
      ))}
    </div>
  );
}
