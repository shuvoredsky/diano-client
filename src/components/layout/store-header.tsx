'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart, Menu, PackageSearch, Search, ShoppingBag, User } from 'lucide-react';
import type { CategoryNode, PublicSiteConfig } from '@/lib/api/shell-data';
import { isSafeUrl } from '@/lib/validations/link-safety';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { useAuth } from '@/features/auth/components/auth-provider';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CategoryMegaMenu } from './category-mega-menu';
import { cn } from '@/lib/utils';

const MobileCategoryDrawer = dynamic(
  () => import('./mobile-category-drawer').then((mod) => mod.MobileCategoryDrawer),
  { ssr: false }
);

export const OPEN_MOBILE_DRAWER_EVENT = 'diano:open-mobile-drawer';

export interface StoreHeaderProps {
  siteConfig: PublicSiteConfig;
  categories: CategoryNode[];
  cartCount?: number;
  wishlistCount?: number;
}

export function StoreHeader({
  siteConfig,
  categories,
  cartCount = 0,
  wishlistCount = 0,
}: StoreHeaderProps) {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const lastScrollY = useRef(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [logoError, setLogoError] = useState(false);
  const storeName = siteConfig.storeName || 'DIANO';
  const safeLogo =
    !logoError &&
    isSafeUrl(siteConfig.logo) &&
    /^https?:\/\//i.test(siteConfig.logo!.trim())
      ? siteConfig.logo!.trim()
      : null;

  useEffect(() => {
    function handleOpenDrawer() {
      setMobileMenuOpen(true);
    }
    window.addEventListener(OPEN_MOBILE_DRAWER_EVENT, handleOpenDrawer);
    return () => window.removeEventListener(OPEN_MOBILE_DRAWER_EVENT, handleOpenDrawer);
  }, []);

  useEffect(() => {
    function handleScroll() {
      const currentY = window.scrollY;
      if (currentY <= 80) {
        setHiddenOnScroll(false);
      } else if (currentY > lastScrollY.current + 8) {
        setHiddenOnScroll(true);
      } else if (currentY < lastScrollY.current - 8) {
        setHiddenOnScroll(false);
      }
      lastScrollY.current = currentY;
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  function navigateToSearch(term: string) {
    const trimmed = term.trim();
    if (!trimmed) {
      router.push('/search');
      return;
    }
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  function handleSearchChange(value: string) {
    setQuery(value);
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    // Debounce keeps input responsive without firing requests while typing
    debounceRef.current = setTimeout(() => {
      // Reserved for Phase 3 live search suggestions
    }, 250);
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigateToSearch(query);
  }

  return (
    <header
      className={cn(
        'sticky top-0 z-[var(--z-sticky)] border-b border-border bg-background/95 backdrop-blur-md transition-transform duration-200 motion-reduce:transition-none',
        hiddenOnScroll && '-translate-y-full'
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Mobile menu button + Brand */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileMenuOpen}
            data-testid="mobile-menu-trigger"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors hover:bg-mint md:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <Link
            href="/"
            aria-label={safeLogo ? `${storeName} Home` : undefined}
            className="inline-flex items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
          >
            {safeLogo ? (
              <Image
                src={safeLogo}
                alt={storeName}
                width={120}
                height={36}
                priority
                onError={() => setLogoError(true)}
                className="h-8 w-auto object-contain"
              />
            ) : (
              <>
                <span
                  aria-hidden="true"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-forest font-display text-base font-extrabold text-white"
                >
                  {storeName.charAt(0).toUpperCase()}
                </span>
                <span className="font-display text-xl font-extrabold tracking-tight text-foreground">
                  {storeName}
                </span>
              </>
            )}
          </Link>
        </div>

        {/* Center: Search bar (desktop/tablet) */}
        <form
          role="search"
          onSubmit={handleSearchSubmit}
          className="hidden max-w-md flex-1 items-center md:flex"
        >
          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search products, categories..."
              aria-label="Search products"
              className="h-10 w-full rounded-lg border border-border bg-card pr-4 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-forest focus:ring-2 focus:ring-forest/20 focus:outline-none"
            />
          </div>
        </form>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/track-order"
            className="hidden h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-foreground transition-colors hover:bg-mint hover:text-forest lg:inline-flex"
          >
            <PackageSearch className="h-4 w-4" aria-hidden="true" />
            <span>Track Order</span>
          </Link>

          <Link
            href="/account/wishlist"
            aria-label={`Wishlist (${wishlistCount} items)`}
            className="relative hidden h-10 w-10 items-center justify-center rounded-lg border border-transparent text-foreground transition-colors hover:bg-mint hover:text-forest sm:inline-flex"
          >
            <Heart className="h-5 w-5" aria-hidden="true" />
            {wishlistCount > 0 ? (
              <span
                data-testid="wishlist-count"
                className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-forest px-1 text-[10px] font-bold text-white"
              >
                {wishlistCount}
              </span>
            ) : null}
          </Link>

          <Link
            href="/cart"
            prefetch={false}
            aria-label={`Cart (${cartCount} items)`}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-transparent text-foreground transition-colors hover:bg-mint hover:text-forest"
          >
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            {cartCount > 0 ? (
              <span
                data-testid="cart-count"
                className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-forest px-1 text-[10px] font-bold text-white"
              >
                {cartCount}
              </span>
            ) : null}
          </Link>

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Account menu"
              className="hidden h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-transparent text-foreground transition-colors hover:bg-mint hover:text-forest sm:inline-flex"
            >
              <User className="h-5 w-5" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {isAuthenticated && user ? (
                <>
                  <DropdownMenuItem render={<Link href="/account" />}>
                    {user.name} (Account)
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link href="/account/orders" />}>
                    My Orders
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link href="/account/wishlist" />}>
                    Wishlist
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={async () => {
                      await logout();
                      router.push('/');
                    }}
                  >
                    Sign out
                  </DropdownMenuItem>
                </>
              ) : (
                <>
                  <DropdownMenuItem render={<Link href="/login" />}>Sign in</DropdownMenuItem>
                  <DropdownMenuItem render={<Link href="/register" />}>
                    Create account
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link href="/track-order" />}>
                    Track order
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <ThemeToggle />
        </div>
      </div>

      {/* Desktop category navigation + lazy mega-menu */}
      <CategoryMegaMenu categories={categories} />

      {/* Mobile slide-out drawer (lazy-loaded on first open) */}
      {mobileMenuOpen ? (
        <MobileCategoryDrawer
          open={mobileMenuOpen}
          onOpenChange={setMobileMenuOpen}
          categories={categories}
          storeName={storeName}
        />
      ) : null}
    </header>
  );
}
