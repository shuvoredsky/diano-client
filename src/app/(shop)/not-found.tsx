import Link from 'next/link';
import { Home, PackageSearch, Search } from 'lucide-react';

export default function ShopNotFound() {
  return (
    <div
      data-testid="shop-not-found"
      className="mx-auto flex max-w-lg flex-col items-center space-y-4 px-4 py-16 text-center"
    >
      <p className="font-mono text-sm font-bold text-forest dark:text-primary">404</p>
      <h1 className="font-display text-3xl font-extrabold text-foreground">Page not found</h1>
      <p className="text-sm text-muted-foreground">
        The product, category, or page you are looking for may have moved or is no longer available.
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Link
          href="/"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>
        <Link
          href="/search"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-mint"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>Search Catalog</span>
        </Link>
        <Link
          href="/track-order"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-mint"
        >
          <PackageSearch className="h-4 w-4" aria-hidden="true" />
          <span>Track Order</span>
        </Link>
      </div>
    </div>
  );
}
