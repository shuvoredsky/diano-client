'use client';

import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface QuantityStepperProps {
  value: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  onChange: (nextValue: number) => void;
  ariaLabel?: string;
  className?: string;
}

export function QuantityStepper({
  value,
  min = 1,
  max = 99,
  disabled = false,
  onChange,
  ariaLabel = 'Quantity',
  className,
}: QuantityStepperProps) {
  const canDecrement = !disabled && value > min;
  const canIncrement = !disabled && value < max;

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex h-10 items-center rounded-xl border border-border bg-card',
        className
      )}
    >
      <button
        type="button"
        disabled={!canDecrement}
        onClick={() => canDecrement && onChange(value - 1)}
        aria-label="Decrease quantity"
        className="flex h-full w-10 cursor-pointer items-center justify-center rounded-l-xl text-foreground transition-colors hover:bg-mint disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <span
        aria-live="polite"
        className="min-w-10 select-none text-center font-mono text-sm font-semibold tabular-nums text-foreground"
      >
        {value}
      </span>
      <button
        type="button"
        disabled={!canIncrement}
        onClick={() => canIncrement && onChange(value + 1)}
        aria-label="Increase quantity"
        className="flex h-full w-10 cursor-pointer items-center justify-center rounded-r-xl text-foreground transition-colors hover:bg-mint disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
