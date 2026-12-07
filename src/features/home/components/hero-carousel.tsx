'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { HomeBanner } from '../types/home.types';
import { buildCloudinaryUrl, IMAGE_BLUR_PLACEHOLDER } from '@/lib/media/cloudinary';
import { isSafeUrl } from '@/lib/validations/link-safety';
import { cn } from '@/lib/utils';

export interface HeroCarouselProps {
  banners: HomeBanner[];
}

export function HeroCarousel({ banners }: HeroCarouselProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: banners.length > 1 });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);
  const scrollTo = useCallback((idx: number) => emblaApi?.scrollTo(idx), [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    onSelect();
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
      emblaApi.off('reInit', onSelect);
    };
  }, [emblaApi]);

  // Autoplay disabled under prefers-reduced-motion and paused on hover/focus
  useEffect(() => {
    if (!emblaApi || banners.length <= 1 || isPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      emblaApi.scrollNext();
    }, 5000);

    return () => window.clearInterval(timer);
  }, [emblaApi, banners.length, isPaused]);

  if (banners.length === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured promotions"
      data-testid="home-hero"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className="relative mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 sm:pt-6"
    >
      <div className="relative overflow-hidden rounded-2xl border border-border bg-mint/40 dark:ring-1 dark:ring-white/10">
        <div ref={emblaRef} className="overflow-hidden">
          <div className="flex">
            {banners.map((banner, index) => {
              const safeHref = isSafeUrl(banner.linkUrl) ? banner.linkUrl!.trim() : null;
              const isExternal = safeHref ? /^https?:\/\//i.test(safeHref) : false;
              const isFirst = index === 0;
              const imgSrc = buildCloudinaryUrl(banner.desktopImage, { width: 1440 });

              return (
                <div
                  key={banner.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`Slide ${index + 1} of ${banners.length}`}
                  className="relative aspect-[16/9] min-w-0 flex-[0_0_100%] sm:aspect-[21/9] lg:aspect-[21/8]"
                >
                  <Image
                    src={imgSrc}
                    alt={banner.altText || banner.title}
                    fill
                    priority={isFirst}
                    fetchPriority={isFirst ? 'high' : undefined}
                    loading={isFirst ? 'eager' : 'lazy'}
                    placeholder="blur"
                    blurDataURL={IMAGE_BLUR_PLACEHOLDER}
                    sizes="(max-width: 768px) 100vw, 1280px"
                    className="object-cover"
                  />

                  {/* Scrim ensures WCAG AA text contrast in both light and dark modes */}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#0e221b]/85 via-[#0e221b]/45 to-transparent" />

                  <div className="absolute inset-0 flex flex-col justify-center px-6 sm:px-10 lg:px-14">
                    <div className="max-w-lg space-y-2 sm:space-y-3">
                      <h2 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                        {banner.title}
                      </h2>
                      {banner.subtitle ? (
                        <p className="line-clamp-2 text-sm text-white/90 sm:text-base">
                          {banner.subtitle}
                        </p>
                      ) : null}
                      {safeHref ? (
                        <div className="pt-1">
                          {isExternal ? (
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-10 items-center rounded-xl bg-forest px-5 text-sm font-semibold text-white transition-colors hover:bg-forest/90"
                            >
                              {banner.ctaText || 'Shop now'}
                            </a>
                          ) : (
                            <Link
                              href={safeHref}
                              prefetch={false}
                              className="inline-flex h-10 items-center rounded-xl bg-forest px-5 text-sm font-semibold text-white transition-colors hover:bg-forest/90"
                            >
                              {banner.ctaText || 'Shop now'}
                            </Link>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {banners.length > 1 ? (
          <>
            <button
              type="button"
              onClick={scrollPrev}
              aria-label="Previous slide"
              className="absolute top-1/2 left-3 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-card/90 text-foreground shadow-sm transition-colors hover:bg-card sm:inline-flex"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={scrollNext}
              aria-label="Next slide"
              className="absolute top-1/2 right-3 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-card/90 text-foreground shadow-sm transition-colors hover:bg-card sm:inline-flex"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-2">
              {banners.map((banner, idx) => (
                <button
                  key={banner.id}
                  type="button"
                  onClick={() => scrollTo(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  aria-current={idx === selectedIndex ? 'true' : undefined}
                  className={cn(
                    'h-2.5 cursor-pointer rounded-full transition-all',
                    idx === selectedIndex ? 'w-7 bg-white' : 'w-2.5 bg-white/55 hover:bg-white/80'
                  )}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
