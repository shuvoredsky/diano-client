import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { AppProviders } from '@/providers/app-providers';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <AppProviders>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <header className="border-b border-border bg-background/95">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-semibold text-foreground transition-colors hover:text-forest"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to DIANO</span>
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6"
        >
          <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-md)] sm:p-8">
            {children}
          </div>
        </main>
      </div>
    </AppProviders>
  );
}

