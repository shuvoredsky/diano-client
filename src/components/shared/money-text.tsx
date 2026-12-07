import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { formatBdtAmount } from '@/lib/format/money';
import { SITE_CONFIG } from '@/config/site';

export interface MoneyTextProps extends HTMLAttributes<HTMLSpanElement> {
  amount: string | number | null | undefined;
  symbol?: string;
  showSymbol?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

const SIZE_CLASSES: Record<NonNullable<MoneyTextProps['size']>, string> = {
  xs: 'text-xs',
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-lg font-semibold',
  xl: 'text-xl font-bold',
  '2xl': 'text-2xl font-black tracking-tight',
};

export function MoneyText({
  amount,
  symbol = SITE_CONFIG.currencySymbol,
  showSymbol = true,
  size = 'md',
  className,
  ...props
}: MoneyTextProps) {
  const formatted = formatBdtAmount(amount);

  return (
    <span
      className={cn('tabular-nums inline-flex items-center font-medium', SIZE_CLASSES[size], className)}
      {...props}
    >
      {showSymbol && <span className="mr-1 select-none font-sans opacity-90">{symbol}</span>}
      <span>{formatted}</span>
    </span>
  );
}
