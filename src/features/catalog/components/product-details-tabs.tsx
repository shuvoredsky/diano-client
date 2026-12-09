'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ProductDetailsTabsProps {
  sanitizedDescription: string;
  specEntries: Array<[string, unknown]>;
  reviewCount: number;
}

const COLLAPSE_THRESHOLD = 420;

export function ProductDetailsTabs({
  sanitizedDescription,
  specEntries,
  reviewCount,
}: ProductDetailsTabsProps) {
  const hasSpecs = specEntries.length > 0;
  const [activeTab, setActiveTab] = useState<'description' | 'specs'>('description');
  const [expanded, setExpanded] = useState(false);

  const isLongDescription = sanitizedDescription.length > COLLAPSE_THRESHOLD;

  return (
    <section aria-label="Product details" className="border-t border-border pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div role="tablist" aria-label="Product information sections" className="flex items-center gap-2">
          <button
            type="button"
            role="tab"
            id="tab-description"
            aria-selected={activeTab === 'description'}
            aria-controls="panel-description"
            onClick={() => setActiveTab('description')}
            className={cn(
              'cursor-pointer rounded-full px-4 py-1.5 text-sm font-semibold transition-colors',
              activeTab === 'description'
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted/60 text-muted-foreground hover:text-foreground'
            )}
          >
            Description
          </button>

          {hasSpecs ? (
            <button
              type="button"
              role="tab"
              id="tab-specs"
              aria-selected={activeTab === 'specs'}
              aria-controls="panel-specs"
              onClick={() => setActiveTab('specs')}
              className={cn(
                'cursor-pointer rounded-full px-4 py-1.5 text-sm font-semibold transition-colors',
                activeTab === 'specs'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted/60 text-muted-foreground hover:text-foreground'
              )}
            >
              Specifications ({specEntries.length})
            </button>
          ) : null}
        </div>

        <a
          href="#reviews"
          className="text-xs font-semibold text-forest hover:underline dark:text-primary"
        >
          Reviews ({reviewCount})
        </a>
      </div>

      {activeTab === 'description' ? (
        <div
          id="panel-description"
          role="tabpanel"
          aria-labelledby="tab-description"
          className="pt-5"
        >
          <div
            className={cn(
              'prose prose-sm max-w-none text-muted-foreground dark:prose-invert',
              isLongDescription && !expanded && 'relative max-h-44 overflow-hidden'
            )}
          >
            <div dangerouslySetInnerHTML={{ __html: sanitizedDescription }} />
            {isLongDescription && !expanded ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-background to-transparent"
              />
            ) : null}
          </div>

          {isLongDescription ? (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="mt-3 inline-flex cursor-pointer items-center gap-1 rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:border-primary hover:bg-mint/60 dark:text-primary"
            >
              <span>{expanded ? 'Show less' : 'Show more'}</span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          ) : null}
        </div>
      ) : (
        <div
          id="panel-specs"
          role="tabpanel"
          aria-labelledby="tab-specs"
          className="pt-5"
        >
          <dl className="divide-y divide-border rounded-2xl border border-border bg-card">
            {specEntries.map(([key, val]) => (
              <div key={key} className="grid grid-cols-2 gap-3 px-4 py-3 text-sm sm:grid-cols-3">
                <dt className="font-medium text-muted-foreground capitalize">
                  {key.replace(/[_-]+/g, ' ')}
                </dt>
                <dd className="font-semibold text-foreground sm:col-span-2">{String(val)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
