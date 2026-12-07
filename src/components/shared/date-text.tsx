import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { formatDateDhaka, type DhakaDateFormat } from '@/lib/format/date';
import { SITE_CONFIG } from '@/config/site';

export interface DateTextProps extends HTMLAttributes<HTMLSpanElement> {
  date: string | Date | number | null | undefined;
  format?: DhakaDateFormat;
  fallback?: string;
  showTimezone?: boolean;
}

export function DateText({
  date,
  format = 'datetime',
  fallback = '—',
  showTimezone = false,
  className,
  ...props
}: DateTextProps) {
  const formatted = formatDateDhaka(date, format, fallback);

  return (
    <span
      className={cn('tabular-nums inline-flex items-center text-inherit', className)}
      title={date ? String(date) : undefined}
      {...props}
    >
      <span>{formatted}</span>
      {showTimezone && formatted !== fallback && (
        <span className="ml-1 text-[10px] uppercase text-muted-foreground">
          {SITE_CONFIG.timezoneLabel}
        </span>
      )}
    </span>
  );
}
