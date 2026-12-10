import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { serializeJsonLd } from '@/lib/seo/json-ld';
import { cn } from '@/lib/utils';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  siteUrl?: string;
  includeJsonLd?: boolean;
  className?: string;
}

export function Breadcrumbs({
  items,
  siteUrl = '',
  includeJsonLd = false,
  className,
}: BreadcrumbsProps) {
  if (items.length === 0) return null;

  const jsonLd = includeJsonLd
    ? {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: item.label,
          ...(item.href ? { item: `${siteUrl.replace(/\/$/, '')}${item.href}` } : {}),
        })),
      }
    : null;

  return (
    <>
      <nav aria-label="Breadcrumb" className={cn('text-xs text-muted-foreground', className)}>
        <ol className="flex flex-wrap items-center gap-1.5">
          {items.map((item, idx) => {
            const isLast = idx === items.length - 1;
            return (
              <li key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5">
                {idx > 0 && <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />}
                {isLast || !item.href ? (
                  <span
                    aria-current={isLast ? 'page' : undefined}
                    className={isLast ? 'font-semibold text-foreground' : undefined}
                  >
                    {item.label}
                  </span>
                ) : (
                  <Link href={item.href} className="transition-colors hover:text-foreground">
                    {item.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
      )}
    </>
  );
}
