'use client';

import { Suspense, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  RotateCcw,
  User,
} from 'lucide-react';
import { AuthGuard } from '@/features/auth/components/auth-guard';
import { useAuth } from '@/features/auth/components/auth-provider';
import { AppProviders } from '@/providers/app-providers';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { cn } from '@/lib/utils';

const ACCOUNT_NAV = [
  { href: '/account', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/account/profile', label: 'Profile & Security', icon: User, exact: false },
  { href: '/account/addresses', label: 'Addresses', icon: MapPin, exact: false },
  { href: '/account/orders', label: 'Orders', icon: Package, exact: false },
  { href: '/account/returns', label: 'Returns', icon: RotateCcw, exact: false },
  { href: '/account/wishlist', label: 'Wishlist', icon: Heart, exact: false },
];

function AccountShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  async function handleLogout() {
    await logout();
    router.push('/');
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-[var(--z-sticky)] border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-foreground transition-colors hover:bg-mint hover:text-forest"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Storefront</span>
            </Link>
            <span className="text-border">|</span>
            <span className="font-display text-base font-extrabold tracking-tight">My Account</span>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <span className="hidden text-sm font-medium text-muted-foreground sm:inline">
                {user.name}
              </span>
            ) : null}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 md:grid-cols-[240px_1fr] md:py-8">
        <aside aria-label="Account navigation" className="space-y-1">
          <nav className="flex gap-1 overflow-x-auto pb-2 md:flex-col md:overflow-visible md:pb-0">
            {ACCOUNT_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname?.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl px-3.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-forest text-white'
                      : 'text-foreground hover:bg-mint hover:text-forest'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <button
              type="button"
              onClick={handleLogout}
              data-testid="account-logout-btn"
              className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3.5 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 md:mt-4"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </nav>
        </aside>

        <main id="main-content" className="min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <AppProviders>
      <Suspense fallback={null}>
        <AuthGuard>
          <AccountShell>{children}</AccountShell>
        </AuthGuard>
      </Suspense>
    </AppProviders>
  );
}

