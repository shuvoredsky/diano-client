import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { MoneyText } from '@/components/shared/money-text';
import { PriceText } from '@/components/shared/price-text';
import { DateText } from '@/components/shared/date-text';
import { Rating } from '@/components/shared/rating';
import { SectionHeader } from '@/components/shared/section-header';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { ProductCard } from '@/components/shared/product-card';
import {
  BannerSkeleton,
  CategoryStripSkeleton,
  ProductRowSkeleton,
  TextBlockSkeleton,
} from '@/components/shared/skeletons';

export const dynamic = 'force-dynamic';

/**
 * Dev-only visual design system showcase.
 * Strictly returns 404 in production and is never linked from storefront navigation.
 */
export default function DesignSystemShowcasePage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return (
    <main className="mx-auto max-w-6xl space-y-10 px-6 py-10">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-foreground">
            DIANO Design System (Dev Only)
          </h1>
          <p className="text-sm text-muted-foreground">
            Mint & Forest tokens — বাংলা ও Latin typography check
          </p>
        </div>
        <ThemeToggle />
      </div>

      <section className="space-y-3">
        <SectionHeader title="Buttons & Badges" viewAllHref="/" />
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="destructive">Destructive</Button>
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="destructive">Out of Stock</Badge>
        </div>
      </section>

      <section className="space-y-3">
        <SectionHeader title="Money, Price, Date & Rating" />
        <div className="flex flex-wrap items-center gap-6 rounded-2xl border border-border bg-card p-4">
          <MoneyText amount="12500.00" size="lg" />
          <PriceText price="1850.00" compareAtPrice="2400.00" showDiscountBadge />
          <DateText date="2026-12-07T10:00:00.000Z" showTimezone />
          <Rating value={4.5} count={18} />
        </div>
      </section>

      <section className="space-y-3">
        <SectionHeader title="Breadcrumbs & States" />
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'Men', href: '/categories/men' },
            { label: 'Cotton Panjabi' },
          ]}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <EmptyState title="Empty state example" description="No items match your selection." />
          <ErrorState title="Error state example" message="Failed to load section." />
        </div>
      </section>

      <section className="space-y-3">
        <SectionHeader title="ProductCard Variants" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <ProductCard name="Heritage Cotton Panjabi" slug="demo-1" price="2200" compareAtPrice="2800" rating={4.8} reviewCount={12} isNew />
          <ProductCard name="Sold Out Linen Shirt" slug="demo-2" price="1650" inStock={false} />
        </div>
      </section>

      <section className="space-y-6">
        <SectionHeader title="Zero-CLS Skeletons" />
        <BannerSkeleton />
        <CategoryStripSkeleton />
        <ProductRowSkeleton count={4} />
        <TextBlockSkeleton />
      </section>
    </main>
  );
}
