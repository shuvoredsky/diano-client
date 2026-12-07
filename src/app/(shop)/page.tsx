import { ThemeToggle } from '@/components/shared/theme-toggle';
import { SITE_CONFIG } from '@/config/site';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center gap-6 px-6 py-20 text-center">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary font-display text-lg font-extrabold text-primary-foreground">
          D
        </span>
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-foreground">
          {SITE_CONFIG.brandName}
        </h1>
        <ThemeToggle />
      </div>
      <p className="max-w-md text-sm text-muted-foreground">
        {SITE_CONFIG.tagline} — Storefront foundation ready for Phase 2.
      </p>
    </main>
  );
}
