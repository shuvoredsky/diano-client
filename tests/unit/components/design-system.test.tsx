import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { PriceText, computeDiscountPercent } from '@/components/shared/price-text';
import { Rating } from '@/components/shared/rating';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { Pagination } from '@/components/shared/pagination';
import { QuantityStepper } from '@/components/shared/quantity-stepper';
import { ProductCard } from '@/components/shared/product-card';
import { SectionHeader } from '@/components/shared/section-header';
import { ImageGallery } from '@/components/shared/image-gallery';

describe('Design System Components', () => {
  it('PriceText renders BDT price, compareAtPrice, and discount badge', () => {
    expect(computeDiscountPercent('1500', '2000')).toBe(25);
    expect(computeDiscountPercent('2000', '2000')).toBeNull();

    render(<PriceText price="1500" compareAtPrice="2000" showDiscountBadge />);
    expect(screen.getByText(/1,500/)).toBeInTheDocument();
    expect(screen.getByText(/2,000/)).toBeInTheDocument();
    expect(screen.getByText('-25%')).toBeInTheDocument();
  });

  it('Rating renders accessible rating summary and review count', () => {
    render(<Rating value={4.5} count={42} />);
    expect(screen.getByLabelText(/4\.5 out of 5 stars/i)).toBeInTheDocument();
    expect(screen.getByText('(42)')).toBeInTheDocument();
  });

  it('EmptyState and ErrorState render messages and retry callback', () => {
    const onRetry = vi.fn();
    render(
      <>
        <EmptyState title="Nothing here" description="Try another filter." />
        <ErrorState title="Failed to load" message="Network error" onRetry={onRetry} />
      </>
    );
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    expect(screen.getByText('Failed to load')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('Breadcrumbs marks the final crumb as current page', () => {
    render(
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Men', href: '/categories/men' },
          { label: 'Panjabi' },
        ]}
      />
    );
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByText('Panjabi')).toHaveAttribute('aria-current', 'page');
  });

  it('Pagination preserves searchParams and highlights current page', () => {
    render(
      <Pagination
        currentPage={2}
        totalPages={5}
        basePath="/search"
        searchParams={{ q: 'panjabi' }}
      />
    );
    expect(screen.getByRole('link', { name: '2' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: '3' })).toHaveAttribute(
      'href',
      '/search?q=panjabi&page=3'
    );
  });

  it('QuantityStepper respects min and max bounds', () => {
    const onChange = vi.fn();
    const { rerender } = render(<QuantityStepper value={1} min={1} max={3} onChange={onChange} />);

    const decBtn = screen.getByRole('button', { name: 'Decrease quantity' });
    const incBtn = screen.getByRole('button', { name: 'Increase quantity' });
    expect(decBtn).toBeDisabled();

    fireEvent.click(incBtn);
    expect(onChange).toHaveBeenCalledWith(2);

    rerender(<QuantityStepper value={3} min={1} max={3} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Increase quantity' })).toBeDisabled();
  });

  it('ProductCard renders product link, discount badge, and sold-out state', () => {
    render(
      <ProductCard
        name="Cotton Panjabi"
        slug="cotton-panjabi"
        price="1800"
        compareAtPrice="2400"
        inStock={false}
      />
    );
    const links = screen.getAllByRole('link', { name: /Cotton Panjabi/i });
    expect(links.length).toBeGreaterThanOrEqual(1);
    expect(links[0]).toHaveAttribute('href', '/products/cotton-panjabi');
    expect(screen.getByText(/Sold out|Out of stock/i)).toBeInTheDocument();
  });

  it('SectionHeader renders title, subtitle, and viewAll link', () => {
    render(
      <SectionHeader
        title="New Arrivals"
        subtitle="Fresh this week"
        viewAllLabel="View all"
        viewAllHref="/sections/new-arrivals"
      />
    );
    expect(screen.getByRole('heading', { name: 'New Arrivals' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View all/i })).toHaveAttribute(
      'href',
      '/sections/new-arrivals'
    );
  });

  it('ImageGallery switches active thumbnail on click', () => {
    render(
      <ImageGallery
        productName="Cotton Panjabi"
        images={[
          { id: 'img-1', url: 'https://res.cloudinary.com/demo/image/upload/a.jpg', alt: 'Front view' },
          { id: 'img-2', url: 'https://res.cloudinary.com/demo/image/upload/b.jpg', alt: 'Back view' },
        ]}
      />
    );
    const secondThumb = screen.getByRole('tab', { name: /View image 2/i });
    fireEvent.click(secondThumb);
    expect(secondThumb).toHaveAttribute('aria-selected', 'true');
  });
});
