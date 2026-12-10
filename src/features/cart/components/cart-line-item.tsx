'use client';

import Image from 'next/image';
import { Trash2 } from 'lucide-react';
import { buildCloudinaryUrl, IMAGE_BLUR_PLACEHOLDER } from '@/lib/media/cloudinary';
import { MoneyText } from '@/components/shared/money-text';
import { QuantityStepper } from '@/components/shared/quantity-stepper';
import type { CartItemDto, CartValidationIssue } from '../types/cart.types';

export interface CartLineItemProps {
  item: CartItemDto;
  issues: CartValidationIssue[];
  onQuantityChange: (variantId: string, quantity: number) => void;
  onRemove: (variantId: string) => void;
}

export function CartLineItem({
  item,
  issues,
  onQuantityChange,
  onRemove,
}: CartLineItemProps) {
  const imgSrc = item.thumbnailUrl ? buildCloudinaryUrl(item.thumbnailUrl, { width: 200 }) : null;

  return (
    <li data-testid={`cart-line-${item.variantId}`} className="flex gap-4 p-4 sm:p-5">
      <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-mint/40">
        {imgSrc ? (
          <Image
            src={imgSrc}
            alt={item.name}
            fill
            sizes="80px"
            placeholder="blur"
            blurDataURL={IMAGE_BLUR_PLACEHOLDER}
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[10px] text-muted-foreground">
            No image
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-foreground">{item.name}</p>
            <p className="text-xs text-muted-foreground">SKU: {item.sku}</p>
          </div>
          <button
            type="button"
            onClick={() => onRemove(item.variantId)}
            aria-label={`Remove ${item.name}`}
            data-testid={`cart-remove-${item.variantId}`}
            className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {issues.map((iss, idx) => (
          <p key={idx} className="text-xs font-medium text-destructive">
            {iss.message}
          </p>
        ))}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-3">
            <QuantityStepper
              value={item.quantity}
              min={1}
              max={99}
              onChange={(qty) => onQuantityChange(item.variantId, qty)}
            />
            <span className="text-xs text-muted-foreground">
              Unit: <MoneyText amount={item.price} />
            </span>
          </div>
          <MoneyText amount={item.lineTotal} className="text-base font-extrabold text-foreground" />
        </div>
      </div>
    </li>
  );
}
