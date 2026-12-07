import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface RatingProps {
  value: number;
  count?: number;
  max?: number;
  size?: 'sm' | 'md';
  className?: string;
}

export function Rating({ value, count, max = 5, size = 'sm', className }: RatingProps) {
  const clamped = Math.max(0, Math.min(max, Number.isFinite(value) ? value : 0));
  const fullStars = Math.round(clamped);
  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  return (
    <div
      role="img"
      aria-label={`${clamped.toFixed(1)} out of ${max} stars${count !== undefined ? `, ${count} reviews` : ''}`}
      className={cn('inline-flex items-center gap-1', className)}
    >
      <div className="flex items-center gap-0.5" aria-hidden="true">
        {Array.from({ length: max }).map((_, idx) => (
          <Star
            key={idx}
            className={cn(
              iconSize,
              idx < fullStars
                ? 'fill-amber-400 text-amber-400'
                : 'fill-transparent text-muted-foreground/40'
            )}
          />
        ))}
      </div>
      {count !== undefined && (
        <span className="text-xs text-muted-foreground">({count})</span>
      )}
    </div>
  );
}
