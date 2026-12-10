'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { buildCloudinaryUrl, IMAGE_BLUR_PLACEHOLDER } from '@/lib/media/cloudinary';
import { MoneyText } from '@/components/shared/money-text';
import type { CheckoutSnapshotItem } from '../types/checkout.types';

export function CheckoutItemsCard({ items }: { items: CheckoutSnapshotItem[] }) {
  return (
    <section
      aria-label="Items in your order"
      className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-sm)]"
    >
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-3">
        <h2 className="inline-flex items-center gap-2 font-display text-base font-bold text-foreground">
          <ShoppingBag className="h-4 w-4 text-forest dark:text-primary" aria-hidden="true" />
          <span>Order Items ({items.length})</span>
        </h2>
        <Link
          href="/cart"
          className="text-xs font-semibold text-forest hover:underline dark:text-primary"
        >
          Edit cart
        </Link>
      </div>

      <ul className="divide-y divide-border">
        {items.map((item) => {
          const imgSrc = item.thumbnailUrl
            ? buildCloudinaryUrl(item.thumbnailUrl, { width: 140 })
            : null;
          return (
            <li key={item.variantId} className="flex items-center gap-3 py-3 text-sm">
              <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-mint/40">
                {imgSrc ? (
                  <Image
                    src={imgSrc}
                    alt={item.name}
                    fill
                    sizes="48px"
                    placeholder="blur"
                    blurDataURL={IMAGE_BLUR_PLACEHOLDER}
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[9px] text-muted-foreground">
                    No img
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-foreground">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  Qty: {item.quantity} · <MoneyText amount={item.price} /> each
                </p>
              </div>
              <MoneyText amount={item.lineTotal} className="font-bold text-foreground" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

