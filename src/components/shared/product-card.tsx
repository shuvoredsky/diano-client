import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { buildCloudinaryUrl, IMAGE_BLUR_PLACEHOLDER } from '@/lib/media/cloudinary';
import { cn } from '@/lib/utils';
import { computeDiscountPercent, PriceText } from './price-text';
import { Rating } from './rating';

export interface ProductCardProps {
  name: string;
  slug: string;
  imageUrl?: string | null;
  imageAlt?: string;
  price: string | number;
  compareAtPrice?: string | number | null;
  rating?: number;
  reviewCount?: number;
  isNew?: boolean;
  isSale?: boolean;
  inStock?: boolean;
  priorityImage?: boolean;
  wishlistSlot?: ReactNode;
  quickAddSlot?: ReactNode;
  className?: string;
}

export function ProductCard({
  name,
  slug,
  imageUrl,
  imageAlt,
  price,
  compareAtPrice,
  rating,
  reviewCount,
  isNew = false,
  isSale = false,
  inStock = true,
  priorityImage = false,
  wishlistSlot,
  quickAddSlot,
  className,
}: ProductCardProps) {
  const discountPct = computeDiscountPercent(price, compareAtPrice);
  const href = `/products/${encodeURIComponent(slug)}`;
  const resolvedSrc = imageUrl ? buildCloudinaryUrl(imageUrl, { width: 640 }) : null;

  return (
    <article
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:border-primary/40 hover:shadow-md',
        !inStock && 'opacity-80',
        className
      )}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-mint/40 dark:ring-1 dark:ring-white/10">
        <Link href={href} className="relative block h-full w-full" aria-label={name}>
          {resolvedSrc ? (
            <Image
              src={resolvedSrc}
              alt={imageAlt || name}
              fill
              priority={priorityImage}
              placeholder="blur"
              blurDataURL={IMAGE_BLUR_PLACEHOLDER}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-mint/50 text-xs font-medium text-mint-foreground">
              No image
            </div>
          )}
        </Link>

        {/* Status / Promo Badges */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col gap-1">
          {!inStock && (
            <Badge variant="destructive" className="text-[10px]">
              Out of Stock
            </Badge>
          )}
          {inStock && discountPct !== null && (
            <Badge className="bg-forest text-[10px] text-white">
              -{discountPct}%
            </Badge>
          )}
          {inStock && isSale && discountPct === null && (
            <Badge className="bg-pastel-peach text-[10px] text-(--pastel-peach-foreground)">
              Sale
            </Badge>
          )}
          {inStock && isNew && (
            <Badge variant="secondary" className="text-[10px]">
              New
            </Badge>
          )}
        </div>

        {/* Wishlist Heart Slot */}
        {wishlistSlot && <div className="absolute right-2.5 top-2.5 z-10">{wishlistSlot}</div>}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <Link
          href={href}
          className="line-clamp-2 min-h-[2.35rem] text-[13px] leading-snug font-semibold text-foreground transition-colors hover:text-primary"
        >
          {name}
        </Link>

        {rating !== undefined && rating > 0 && (
          <Rating value={rating} count={reviewCount} size="sm" />
        )}

        <div className="mt-auto space-y-2.5 pt-2">
          <PriceText price={price} compareAtPrice={compareAtPrice} size="sm" />
          {quickAddSlot && (
            <div className="border-t border-border/60 pt-2">{quickAddSlot}</div>
          )}
        </div>
      </div>
    </article>
  );
}
