import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  viewAllHref?: string;
  viewAllLabel?: string;
  className?: string;
}

export function SectionHeader({
  title,
  subtitle,
  viewAllHref,
  viewAllLabel = 'View all',
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        'flex items-end justify-between gap-4 border-b border-border/70 pb-3',
        className
      )}
    >
      <div className="space-y-1">
        <h2 className="font-display text-base font-extrabold tracking-wide text-foreground uppercase sm:text-lg">
          {title}
        </h2>
        <div className="h-0.5 w-10 rounded-full bg-primary" aria-hidden="true" />
        {subtitle && <p className="text-xs text-muted-foreground sm:text-sm">{subtitle}</p>}
      </div>
      {viewAllHref && (
        <Link
          href={viewAllHref}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:border-primary hover:bg-mint/60 dark:text-primary"
        >
          <span>{viewAllLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
