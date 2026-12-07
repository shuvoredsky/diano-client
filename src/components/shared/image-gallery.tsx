'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import { buildCloudinaryUrl, IMAGE_BLUR_PLACEHOLDER } from '@/lib/media/cloudinary';
import { cn } from '@/lib/utils';

export interface GalleryImageItem {
  id: string;
  url: string;
  alt: string;
}

export interface ImageGalleryProps {
  images: GalleryImageItem[];
  productName: string;
  className?: string;
}

export function ImageGallery({ images, productName, className }: ImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);

  const safeIndex = images.length > 0 ? Math.min(activeIndex, images.length - 1) : 0;
  const activeImage = images[safeIndex];

  const handlePrev = () => {
    if (images.length <= 1) return;
    setActiveIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
    setIsZoomed(false);
  };

  const handleNext = () => {
    if (images.length <= 1) return;
    setActiveIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
    setIsZoomed(false);
  };

  if (!activeImage) {
    return (
      <div
        className={cn(
          'flex aspect-[3/4] w-full items-center justify-center rounded-2xl border border-border bg-mint/40 text-sm text-mint-foreground',
          className
        )}
      >
        No product images available
      </div>
    );
  }

  return (
    <div
      className={cn('space-y-3', className)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') handlePrev();
        if (e.key === 'ArrowRight') handleNext();
      }}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-border bg-mint/30">
        <Image
          src={buildCloudinaryUrl(activeImage.url, { width: 1080 })}
          alt={activeImage.alt || productName}
          fill
          priority={safeIndex === 0}
          placeholder="blur"
          blurDataURL={IMAGE_BLUR_PLACEHOLDER}
          sizes="(max-width: 768px) 100vw, 50vw"
          className={cn(
            'object-cover transition-transform duration-300',
            isZoomed && 'scale-150 cursor-zoom-out'
          )}
          onClick={() => setIsZoomed((z) => !z)}
        />

        <button
          type="button"
          onClick={() => setIsZoomed((z) => !z)}
          aria-label={isZoomed ? 'Zoom out image' : 'Zoom in image'}
          className="absolute right-3 top-3 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-card/85 text-foreground backdrop-blur-xs transition-colors hover:bg-card"
        >
          {isZoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
        </button>

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-card/85 text-foreground backdrop-blur-xs transition-colors hover:bg-card"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next image"
              className="absolute right-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-card/85 text-foreground backdrop-blur-xs transition-colors hover:bg-card"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Product thumbnails">
          {images.map((img, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <button
                key={img.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-label={`View image ${idx + 1} of ${images.length}`}
                onClick={() => {
                  setActiveIndex(idx);
                  setIsZoomed(false);
                }}
                className={cn(
                  'relative h-20 w-16 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition-colors',
                  isSelected ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100'
                )}
              >
                <Image
                  src={buildCloudinaryUrl(img.url, { width: 160 })}
                  alt={img.alt || `${productName} thumbnail ${idx + 1}`}
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
