import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { SectionBoundary } from '@/components/shared/section-boundary';
import { LazyOnView } from '@/components/shared/lazy-on-view';
import { buildCloudinaryUrl } from '@/lib/media/cloudinary';

let shouldThrow = true;

function FlakySection() {
  if (shouldThrow) {
    throw new Error('Section failed');
  }
  return <div>Loaded section content</div>;
}

describe('Loading Primitives', () => {
  it('SectionBoundary catches errors and recovers on Retry click', () => {
    shouldThrow = true;
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <SectionBoundary
        fallback={<div>Loading skeleton...</div>}
        errorTitle="Section unavailable"
      >
        <FlakySection />
      </SectionBoundary>
    );

    expect(screen.getByText('Section unavailable')).toBeInTheDocument();

    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(screen.getByText('Loaded section content')).toBeInTheDocument();

    consoleSpy.mockRestore();
  });

  it('LazyOnView renders fallback until IntersectionObserver triggers', () => {
    let observerCallback: ((entries: Partial<IntersectionObserverEntry>[]) => void) | null = null;
    const disconnect = vi.fn();

    class MockIntersectionObserver {
      constructor(cb: (entries: Partial<IntersectionObserverEntry>[]) => void) {
        observerCallback = cb;
      }
      observe = vi.fn();
      disconnect = disconnect;
      unobserve = vi.fn();
    }

    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

    render(
      <LazyOnView fallback={<div data-testid="lazy-placeholder">Skeleton</div>}>
        <div data-testid="lazy-content">Heavy Below Fold</div>
      </LazyOnView>
    );

    expect(screen.getByTestId('lazy-placeholder')).toBeInTheDocument();
    expect(screen.queryByTestId('lazy-content')).not.toBeInTheDocument();

    act(() => {
      observerCallback?.([{ isIntersecting: true }]);
    });

    expect(screen.getByTestId('lazy-content')).toBeInTheDocument();
    expect(disconnect).toHaveBeenCalled();

    vi.unstubAllGlobals();
  });

  it('buildCloudinaryUrl injects f_auto,q_auto,w_<width> only on Cloudinary URLs', () => {
    const raw = 'https://res.cloudinary.com/diano/image/upload/v1700000/products/panjabi.jpg';
    expect(buildCloudinaryUrl(raw, { width: 600 })).toBe(
      'https://res.cloudinary.com/diano/image/upload/f_auto,q_auto,w_600/v1700000/products/panjabi.jpg'
    );

    const external = 'https://example.com/photo.jpg';
    expect(buildCloudinaryUrl(external, { width: 600 })).toBe(external);
  });
});
