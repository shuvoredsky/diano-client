'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, LayoutGrid, Search, ShoppingBag, User } from 'lucide-react';
import { OPEN_MOBILE_DRAWER_EVENT } from './store-header';
import { cn } from '@/lib/utils';

export function MobileBottomNav() {
  const pathname = usePathname();

  if (pathname?.startsWith('/checkout')) {
    return null;
  }

  function handleOpenCategories() {
    window.dispatchEvent(new CustomEvent(OPEN_MOBILE_DRAWER_EVENT));
  }

  const navItemClass = (active: boolean) =>
    cn(
      'flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition-colors',
      active ? 'text-forest' : 'text-muted-foreground hover:text-foreground'
    );

  return (
    <nav
      aria-label="Mobile navigation"
      data-testid="mobile-bottom-nav"
      className="fixed inset-x-0 bottom-0 z-[var(--z-sticky)] border-t border-border bg-background/95 backdrop-blur-md md:hidden"
    >
      <div className="mx-auto flex max-w-lg items-center justify-around px-1 py-1">
        <Link
          href="/"
          aria-current={pathname === '/' ? 'page' : undefined}
          className={navItemClass(pathname === '/')}
        >
          <Home className="h-5 w-5" aria-hidden="true" />
          <span>Home</span>
        </Link>

        <button
          type="button"
          onClick={handleOpenCategories}
          className={cn(navItemClass(false), 'cursor-pointer')}
        >
          <LayoutGrid className="h-5 w-5" aria-hidden="true" />
          <span>Categories</span>
        </button>

        <Link
          href="/search"
          aria-current={pathname === '/search' ? 'page' : undefined}
          className={navItemClass(pathname === '/search')}
        >
          <Search className="h-5 w-5" aria-hidden="true" />
          <span>Search</span>
        </Link>

        <Link
          href="/cart"
          prefetch={false}
          aria-current={pathname === '/cart' ? 'page' : undefined}
          className={navItemClass(pathname === '/cart')}
        >
          <ShoppingBag className="h-5 w-5" aria-hidden="true" />
          <span>Cart</span>
        </Link>

        <Link
          href="/account"
          prefetch={false}
          aria-current={pathname?.startsWith('/account') ? 'page' : undefined}
          className={navItemClass(Boolean(pathname?.startsWith('/account')))}
        >
          <User className="h-5 w-5" aria-hidden="true" />
          <span>Account</span>
        </Link>
      </div>
    </nav>
  );
}
