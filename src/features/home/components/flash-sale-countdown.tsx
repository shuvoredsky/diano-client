'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Flame } from 'lucide-react';
import type { FlashSaleRaw } from '../types/home.types';

export interface RemainingTime {
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/**
 * Computes remaining countdown parts from an ISO/Asia-Dhaka `endsAt` timestamp.
 * Uses UTC epoch milliseconds so client timezone offsets never skew the countdown.
 */
export function getRemainingTime(endsAt: string, nowMs: number = Date.now()): RemainingTime {
  const endMs = Date.parse(endsAt);
  if (!Number.isFinite(endMs) || endMs <= nowMs) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const totalSeconds = Math.floor((endMs - nowMs) / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { expired: false, days, hours, minutes, seconds };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export interface FlashSaleCountdownProps {
  sale: FlashSaleRaw;
}

export function FlashSaleCountdown({ sale }: FlashSaleCountdownProps) {
  const router = useRouter();
  const refreshedRef = useRef(false);
  // Start with null so SSR and initial client hydration match with zero mismatch
  const [remaining, setRemaining] = useState<RemainingTime | null>(null);

  useEffect(() => {
    const update = () => {
      const next = getRemainingTime(sale.endsAt, Date.now());
      setRemaining(next);
      if (next.expired && !refreshedRef.current) {
        refreshedRef.current = true;
        router.refresh();
      }
    };

    const initialTimer = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 1000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [sale.endsAt, router]);

  if (remaining?.expired) {
    return null;
  }

  const itemCount = sale.items?.length ?? 0;

  return (
    <section
      aria-label={`Flash sale: ${sale.title}`}
      data-testid="home-flash-sale"
      className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6"
    >
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-forest/25 bg-mint/70 px-5 py-5 dark:bg-card sm:flex-row sm:items-center sm:px-7">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-forest px-2.5 py-0.5 text-xs font-semibold text-white">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Flash Sale</span>
          </div>
          <h2 className="font-display text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
            {sale.title}
          </h2>
          {sale.description ? (
            <p className="max-w-xl text-sm text-muted-foreground">{sale.description}</p>
          ) : null}
          {itemCount > 0 ? (
            <p className="text-xs font-medium text-forest dark:text-primary">
              {itemCount} {itemCount === 1 ? 'deal' : 'deals'} live now
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            aria-label="Time remaining"
            data-testid="flash-sale-timer"
            className="flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums"
          >
            {remaining ? (
              <>
                {remaining.days > 0 ? (
                  <span className="rounded-lg bg-forest px-2.5 py-1.5 text-white">
                    {pad2(remaining.days)}d
                  </span>
                ) : null}
                <span className="rounded-lg bg-forest px-2.5 py-1.5 text-white">
                  {pad2(remaining.hours)}h
                </span>
                <span className="text-foreground">:</span>
                <span className="rounded-lg bg-forest px-2.5 py-1.5 text-white">
                  {pad2(remaining.minutes)}m
                </span>
                <span className="text-foreground">:</span>
                <span className="rounded-lg bg-forest px-2.5 py-1.5 text-white">
                  {pad2(remaining.seconds)}s
                </span>
              </>
            ) : (
              <span className="rounded-lg bg-forest px-3 py-1.5 text-white">--:--:--</span>
            )}
          </div>

          <Link
            href="/search"
            className="inline-flex h-10 items-center rounded-xl bg-forest px-4 text-sm font-semibold text-white transition-colors hover:bg-forest/90"
          >
            Shop deals
          </Link>
        </div>
      </div>
    </section>
  );
}
