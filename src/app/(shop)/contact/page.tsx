import type { Metadata } from 'next';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { EmptyState } from '@/components/shared/empty-state';
import { getStorefrontShellData } from '@/lib/api/shell-data';
import { isSafeUrl } from '@/lib/validations/link-safety';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Get in touch with DIANO customer support.',
  alternates: { canonical: '/contact' },
};

export default async function ContactPage() {
  const { siteConfig } = await getStorefrontShellData();
  const phone = siteConfig.contact?.supportPhone || siteConfig.phone || null;
  const email = siteConfig.contact?.supportEmail || siteConfig.email || null;
  const address = siteConfig.contact?.address || siteConfig.address || null;
  const hours = siteConfig.contact?.supportHours || null;

  const safeSocials = Object.entries(siteConfig.socialLinks ?? {}).filter(
    ([, url]) => typeof url === 'string' && isSafeUrl(url)
  );

  const hasAnyContact = Boolean(phone || email || address || safeSocials.length > 0);

  return (
    <div
      data-testid="contact-page"
      className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-10"
    >
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Contact Us' }]} />

      <header className="space-y-2 border-b border-border pb-5">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground">
          Contact {siteConfig.storeName || 'DIANO'}
        </h1>
        <p className="text-sm text-muted-foreground">
          Reach our customer support team using the official channels below.
        </p>
      </header>

      {!hasAnyContact ? (
        <EmptyState
          icon={<Phone className="h-6 w-6" aria-hidden="true" />}
          title="Contact details unavailable"
          description="Support contact information has not been configured yet."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {phone ? (
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Phone className="h-4 w-4 text-forest dark:text-primary" aria-hidden="true" />
                <span>Phone</span>
              </div>
              <a
                href={`tel:${phone}`}
                className="mt-2 inline-block text-sm font-medium text-forest hover:underline dark:text-primary"
              >
                {phone}
              </a>
            </div>
          ) : null}

          {email ? (
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Mail className="h-4 w-4 text-forest dark:text-primary" aria-hidden="true" />
                <span>Email</span>
              </div>
              <a
                href={`mailto:${email}`}
                className="mt-2 inline-block text-sm font-medium text-forest hover:underline dark:text-primary"
              >
                {email}
              </a>
            </div>
          ) : null}

          {address ? (
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <MapPin className="h-4 w-4 text-forest dark:text-primary" aria-hidden="true" />
                <span>Address</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{address}</p>
            </div>
          ) : null}

          {hours ? (
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Clock className="h-4 w-4 text-forest dark:text-primary" aria-hidden="true" />
                <span>Support Hours</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{hours}</p>
            </div>
          ) : null}
        </div>
      )}

      {safeSocials.length > 0 ? (
        <section aria-label="Social links" className="space-y-3 pt-2">
          <h2 className="font-display text-base font-bold text-foreground">Follow Us</h2>
          <div className="flex flex-wrap gap-2.5">
            {safeSocials.map(([label, url]) => (
              <a
                key={label}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center rounded-xl border border-border bg-card px-4 text-xs font-semibold text-foreground capitalize hover:border-primary hover:bg-mint/60"
              >
                {label}
              </a>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
