import { SITE_CONFIG } from '@/config/site';

export default function HomePage() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-5xl flex-col items-center justify-center gap-4 px-6 py-20 text-center">
      <h1 className="font-display text-4xl font-extrabold tracking-tight text-foreground">
        {SITE_CONFIG.brandName}
      </h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {SITE_CONFIG.tagline} — Storefront shell active; homepage sections arrive in Phase 3.
      </p>
    </section>
  );
}
