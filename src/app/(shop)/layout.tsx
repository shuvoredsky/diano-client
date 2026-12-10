import type { ReactNode } from 'react';
import { getStorefrontShellData } from '@/lib/api/shell-data';
import { StorefrontAuthProvider } from '@/lib/auth/storefront-auth';
import { AnnouncementBar } from '@/components/layout/announcement-bar';
import { StoreHeader } from '@/components/layout/store-header';
import { StoreFooter } from '@/components/layout/store-footer';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';
import { RouteFocusManager } from '@/components/shared/route-focus-manager';

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const { siteConfig, categories, pages, announcements } = await getStorefrontShellData();

  return (
    <StorefrontAuthProvider>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[var(--z-tooltip)] focus:rounded-md focus:bg-forest focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>

        <AnnouncementBar announcements={announcements} />

        <StoreHeader siteConfig={siteConfig} categories={categories} />

        <RouteFocusManager />
        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          {children}
        </main>

        <StoreFooter siteConfig={siteConfig} pages={pages} />

        <MobileBottomNav />
      </div>
    </StorefrontAuthProvider>
  );
}
