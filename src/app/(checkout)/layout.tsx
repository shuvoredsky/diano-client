import type { ReactNode } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { AppProviders } from '@/providers/app-providers';
import { ThemeToggle } from '@/components/shared/theme-toggle';

export default function CheckoutLayout({ children }: { children: ReactNode }) {
  return (
    <AppProviders>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <header className="border-b border-border bg-card">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link
              href="/"
              className="font-display text-xl font-extrabold tracking-tight text-forest dark:text-primary"
            >
              DIANO
            </Link>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1 text-xs font-semibold text-mint-foreground">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Secure Checkout</span>
              </span>
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </AppProviders>
  );
}

