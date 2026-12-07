import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { HeroCarousel } from '@/features/home/components/hero-carousel';
import {
  FlashSaleCountdown,
  getRemainingTime,
} from '@/features/home/components/flash-sale-countdown';
import { SectionBoundary } from '@/components/shared/section-boundary';
import { buildHomeJsonLd, buildHomeMetadata, serializeJsonLd } from '@/features/home/api/home-seo';

const mockRefresh = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

vi.mock('embla-carousel-react', () => ({
  default: () => [vi.fn(), undefined],
}));

describe('Home Components & SEO', () => {
  beforeEach(() => {
    mockRefresh.mockReset();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('HeroCarousel returns null when no banners exist and rejects unsafe javascript: banner links', () => {
    const { container } = render(<HeroCarousel banners={[]} />);
    expect(container.firstChild).toBeNull();

    render(
      <HeroCarousel
        banners={[
          {
            id: 'b1',
            placement: 'HOME_HERO',
            title: 'Safe Slide',
            desktopImage: 'https://res.cloudinary.com/diano/image/upload/hero.jpg',
            linkUrl: 'javascript:alert(1)',
            ctaText: 'Bad CTA',
          },
        ]}
      />
    );

    expect(screen.getByText('Safe Slide')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Bad CTA' })).not.toBeInTheDocument();
  });

  it('FlashSaleCountdown parses Asia/Dhaka endsAt, ticks down, hides at zero, and refreshes once', () => {
    // 2026-12-08T00:00:00+06:00 is 2026-12-07T18:00:00Z
    const dhakaEnd = '2026-12-08T00:00:00+06:00';
    const twoSecondsBefore = Date.parse('2026-12-07T17:59:58Z');
    vi.setSystemTime(twoSecondsBefore);

    const parsed = getRemainingTime(dhakaEnd, twoSecondsBefore);
    expect(parsed).toEqual({ expired: false, days: 0, hours: 0, minutes: 0, seconds: 2 });

    render(
      <FlashSaleCountdown
        sale={{
          id: 'fs-dhaka',
          title: 'Dhaka Midnight Sale',
          startsAt: '2026-12-07T12:00:00Z',
          endsAt: dhakaEnd,
          isActive: true,
          items: [],
        }}
      />
    );

    // Initial render before mount effect shows static placeholder (no hydration mismatch)
    expect(screen.getByTestId('flash-sale-timer')).toHaveTextContent('--:--:--');

    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(screen.getByTestId('flash-sale-timer')).toHaveTextContent('02s');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId('flash-sale-timer')).toHaveTextContent('01s');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByTestId('home-flash-sale')).not.toBeInTheDocument();
    expect(mockRefresh).toHaveBeenCalledTimes(1);

    // Further ticks must NOT call router.refresh again
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it('SectionBoundary isolates a throwing section so sibling sections still render', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    function BrokenSection(): never {
      throw new Error('Boom');
    }

    render(
      <div>
        <SectionBoundary fallback={<div>Loading 1</div>} errorTitle="Section 1 failed">
          <BrokenSection />
        </SectionBoundary>
        <SectionBoundary fallback={<div>Loading 2</div>} errorTitle="Section 2 failed">
          <div>Section 2 healthy</div>
        </SectionBoundary>
      </div>
    );

    expect(screen.getByText('Section 1 failed')).toBeInTheDocument();
    expect(screen.getByText('Section 2 healthy')).toBeInTheDocument();
    consoleSpy.mockRestore();
  });

  it('buildHomeMetadata and buildHomeJsonLd emit valid Organization + WebSite SearchAction and escape <', () => {
    const cfg = {
      storeName: 'DIANO',
      tagline: 'Lifestyle',
      logo: '/uploads/settings/local.png', // relative -> omitted in prod JSON-LD
      socialLinks: {
        facebook: 'https://facebook.com/diano',
        instagram: 'javascript:alert(1)',
      },
      seoDefaults: {
        description: 'DIANO Storefront',
        ogImage: 'https://res.cloudinary.com/diano/image/upload/og.jpg',
      },
    };

    const meta = buildHomeMetadata(cfg);
    expect(meta.description).toBe('DIANO Storefront');
    expect(meta.alternates?.canonical).toBeTruthy();

    const jsonLd = buildHomeJsonLd(cfg);
    const serialized = serializeJsonLd({ ...jsonLd, test: '</script>' });
    expect(serialized).not.toContain('</script>');
    expect(serialized).toContain('SearchAction');
    expect(serialized).toContain('https://facebook.com/diano');
    expect(serialized).not.toContain('javascript:');
  });
});
