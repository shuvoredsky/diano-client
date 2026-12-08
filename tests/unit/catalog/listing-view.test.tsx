import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ListingView } from '@/features/catalog/components/listing-view';
import { ListingSkeleton } from '@/features/catalog/components/listing-skeleton';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

describe('ListingView & ListingSkeleton', () => {
  it('renders ListingSkeleton with aria-busy', () => {
    const { container } = render(<ListingSkeleton count={4} />);
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
  });

  it('renders active filter chips, triggers URL update on remove & sort, and shows EmptyState with Clear CTA', () => {
    pushMock.mockReset();

    render(
      <ListingView
        basePath="/categories/men"
        filters={{ minPrice: '1000', featured: true, sort: 'newest', page: 1 }}
        items={[]}
        meta={{ page: 1, limit: 12, total: 0, totalPages: 1 }}
      />
    );

    expect(screen.getByText('No products found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Clear filters' })).toHaveAttribute(
      'href',
      '/categories/men'
    );

    fireEvent.click(screen.getByTestId('filter-chip-minPrice'));
    expect(pushMock).toHaveBeenCalledWith('/categories/men?featured=true', { scroll: false });

    fireEvent.change(screen.getByTestId('catalog-sort-select'), {
      target: { value: 'price_desc' },
    });
    expect(pushMock).toHaveBeenCalledWith(
      '/categories/men?minPrice=1000&featured=true&sort=price_desc',
      { scroll: false }
    );
  });
});
