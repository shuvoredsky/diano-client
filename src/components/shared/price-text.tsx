import { cn } from '@/lib/utils';
import { discountPercent } from '@/lib/format/decimal';
import { MoneyText, type MoneyTextProps } from './money-text';

export interface PriceTextProps {
  price: string | number;
  compareAtPrice?: string | number | null;
  size?: MoneyTextProps['size'];
  showDiscountBadge?: boolean;
  className?: string;
}

export function computeDiscountPercent(
  price: string | number,
  compareAtPrice?: string | number | null
): number | null {
  return discountPercent(compareAtPrice, price);
}

export function PriceText({
  price,
  compareAtPrice,
  size = 'md',
  showDiscountBadge = false,
  className,
}: PriceTextProps) {
  const discountPct = computeDiscountPercent(price, compareAtPrice);

  return (
    <div className={cn('inline-flex flex-wrap items-baseline gap-2', className)}>
      <MoneyText amount={price} size={size} className="font-bold text-foreground" />
      {discountPct !== null && (
        <>
          <MoneyText
            amount={compareAtPrice}
            size="xs"
            className="text-muted-foreground line-through"
          />
          {showDiscountBadge && (
            <span className="rounded-md bg-pastel-peach px-1.5 py-0.5 text-[11px] font-semibold text-(--pastel-peach-foreground)">
              -{discountPct}%
            </span>
          )}
        </>
      )}
    </div>
  );
}
