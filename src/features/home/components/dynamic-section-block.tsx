import { SectionHeader } from '@/components/shared/section-header';
import { getSectionProducts } from '../api/home-api';
import type { HomeSectionNode } from '../types/home.types';
import { HomeProductRow } from './home-product-row';

export interface DynamicSectionBlockProps {
  section: HomeSectionNode;
}

export async function DynamicSectionBlock({ section }: DynamicSectionBlockProps) {
  const products = await getSectionProducts(section.slug, 10);
  if (products.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={section.name}
      data-testid={`home-section-${section.slug}`}
      data-display-order={section.displayOrder}
      className="mx-auto w-full max-w-7xl space-y-4 px-4 py-6 sm:px-6"
    >
      <SectionHeader
        title={section.name}
        subtitle={section.description ?? undefined}
        viewAllHref={`/sections/${encodeURIComponent(section.slug)}`}
        viewAllLabel="View all"
      />
      <HomeProductRow ariaLabel={`${section.name} products`} products={products} />
    </section>
  );
}
