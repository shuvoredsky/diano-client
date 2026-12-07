'use client';

import { useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CategoryNode } from '@/lib/api/shell-data';
import { buildCloudinaryUrl, IMAGE_BLUR_PLACEHOLDER } from '@/lib/media/cloudinary';
import { cn } from '@/lib/utils';

export interface CategoryIconStripProps {
  categories: Array<CategoryNode & { resolvedImage?: string | null }>;
}

const PASTEL_RING_CLASSES = [
  'bg-mint text-mint-foreground',
  'bg-pastel-lavender text-foreground',
  'bg-pastel-sky text-foreground',
  'bg-pastel-peach text-foreground',
  'bg-pastel-softgreen text-foreground',
];

export function CategoryIconStrip({ categories }: CategoryIconStripProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (categories.length === 0) return null;

  function scrollByOffset(delta: number) {
    scrollerRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  }

  return (
    <section
      aria-label="Shop by category"
      data-testid="home-category-strip"
      className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold tracking-tight text-foreground sm:text-xl">
          Shop by Category
        </h2>
        <div className="hidden items-center gap-1.5 md:flex">
          <button
            type="button"
            onClick={() => scrollByOffset(-320)}
            aria-label="Scroll categories left"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-mint"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByOffset(320)}
            aria-label="Scroll categories right"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-mint"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {categories.map((cat, idx) => {
          const initial = cat.name.trim().charAt(0).toUpperCase() || 'D';
          const pastelClass = PASTEL_RING_CLASSES[idx % PASTEL_RING_CLASSES.length];

          return (
            <Link
              key={cat.id}
              href={`/categories/${encodeURIComponent(cat.slug)}`}
              prefetch={false}
              className="group flex w-20 shrink-0 snap-start flex-col items-center gap-2 text-center sm:w-24"
            >
              <div
                className={cn(
                  'relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border border-border transition-transform duration-200 group-hover:scale-105 dark:ring-1 dark:ring-white/10 sm:h-20 sm:w-20',
                  !cat.resolvedImage && pastelClass
                )}
              >
                {cat.resolvedImage ? (
                  <Image
                    src={buildCloudinaryUrl(cat.resolvedImage, { width: 160 })}
                    alt={cat.name}
                    fill
                    sizes="80px"
                    placeholder="blur"
                    blurDataURL={IMAGE_BLUR_PLACEHOLDER}
                    className="object-cover"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="font-display text-lg font-extrabold tracking-tight sm:text-xl"
                  >
                    {initial}
                  </span>
                )}
              </div>
              <span className="line-clamp-2 text-xs font-medium text-foreground transition-colors group-hover:text-forest sm:text-sm">
                {cat.name}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
