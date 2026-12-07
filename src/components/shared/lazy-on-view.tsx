'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

export interface LazyOnViewProps {
  children: ReactNode;
  fallback: ReactNode;
  rootMargin?: string;
  className?: string;
}

/**
 * Defers mounting below-the-fold client subtrees until within `rootMargin` of the viewport.
 */
export function LazyOnView({
  children,
  fallback,
  rootMargin = '300px',
  className,
}: LazyOnViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(
    () => typeof window !== 'undefined' && typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    if (isVisible) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [isVisible, rootMargin]);

  return (
    <div ref={containerRef} className={className}>
      {isVisible ? children : fallback}
    </div>
  );
}
