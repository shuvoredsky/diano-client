'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import type { AnnouncementBanner } from '@/lib/api/shell-data';
import { isSafeUrl } from '@/lib/validations/link-safety';

const STORAGE_KEY = 'diano_dismissed_announcement_id';
const emptySubscribe = () => () => {};

function readDismissedId(): string | null {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export interface AnnouncementBarProps {
  announcements: AnnouncementBanner[];
}

export function AnnouncementBar({ announcements }: AnnouncementBarProps) {
  const active = announcements[0];
  const [dismissedLocally, setDismissedLocally] = useState(false);

  const storedDismissedId = useSyncExternalStore(
    emptySubscribe,
    () => readDismissedId(),
    () => null
  );

  if (!active || dismissedLocally || storedDismissedId === active.id) {
    return null;
  }

  const safeLink = isSafeUrl(active.linkUrl) ? active.linkUrl!.trim() : null;
  const isExternal = safeLink ? /^https?:\/\//i.test(safeLink) : false;

  function handleDismiss() {
    setDismissedLocally(true);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, active!.id);
    } catch {
      // Ignore storage errors in private browsing modes
    }
  }

  return (
    <div
      role="region"
      aria-label="Store announcement"
      data-testid="announcement-bar"
      className="relative bg-forest text-white"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-x-3 px-10 py-2 text-center text-xs font-medium sm:text-sm">
        <p className="truncate">
          <span>{active.title}</span>
          {active.subtitle ? (
            <span className="ml-1.5 hidden text-white/85 sm:inline">{active.subtitle}</span>
          ) : null}
        </p>

        {safeLink ? (
          isExternal ? (
            <a
              href={safeLink}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 font-semibold underline underline-offset-4 hover:text-mint"
            >
              {active.ctaText || 'Learn more'}
            </a>
          ) : (
            <Link
              href={safeLink}
              className="shrink-0 font-semibold underline underline-offset-4 hover:text-mint"
            >
              {active.ctaText || 'Learn more'}
            </Link>
          )
        ) : null}
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss announcement"
        data-testid="announcement-dismiss"
        className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-white/85 transition-colors hover:bg-white/15 hover:text-white"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
