import Link from 'next/link';
import { Mail, MapPin, Phone, Clock } from 'lucide-react';
import type { PublicPageNavItem, PublicSiteConfig, SocialLinks } from '@/lib/api/shell-data';
import { isSafeUrl } from '@/lib/validations/link-safety';

export interface StoreFooterProps {
  siteConfig: PublicSiteConfig;
  pages: PublicPageNavItem[];
}

const SOCIAL_LABELS: { key: keyof SocialLinks; label: string }[] = [
  { key: 'facebook', label: 'Facebook' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'twitter', label: 'X / Twitter' },
  { key: 'tiktok', label: 'TikTok' },
];

export function StoreFooter({ siteConfig, pages }: StoreFooterProps) {
  const storeName = siteConfig.storeName || 'DIANO';
  const supportPhone = siteConfig.contact?.supportPhone || siteConfig.phone;
  const supportEmail = siteConfig.contact?.supportEmail || siteConfig.email;
  const address = siteConfig.contact?.address || siteConfig.address;
  const supportHours = siteConfig.contact?.supportHours;

  const validSocials = SOCIAL_LABELS.flatMap(({ key, label }) => {
    const raw = siteConfig.socialLinks?.[key];
    if (!isSafeUrl(raw)) return [];
    const href = raw!.trim();
    if (!/^https?:\/\//i.test(href)) return [];
    return [{ key, label, href }];
  });

  const policyPages = pages.filter((p) => p.type === 'POLICY');
  const infoPages = pages.filter((p) => p.type !== 'POLICY');

  const currentYear = new Date().getFullYear();

  return (
    <footer
      aria-label="Site footer"
      className="border-t border-border bg-card pb-20 text-card-foreground md:pb-0"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        {/* Column 1: Brand & Social */}
        <div className="space-y-4">
          <Link href="/" className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-forest font-display text-sm font-extrabold text-white"
            >
              {storeName.charAt(0).toUpperCase()}
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-foreground">
              {storeName}
            </span>
          </Link>

          {siteConfig.tagline ? (
            <p className="text-sm leading-relaxed text-muted-foreground">{siteConfig.tagline}</p>
          ) : null}

          {validSocials.length > 0 ? (
            <ul aria-label="Social media links" className="flex flex-wrap gap-2 pt-1">
              {validSocials.map((social) => (
                <li key={social.key}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-forest hover:bg-mint hover:text-forest"
                  >
                    {social.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {/* Column 2: Customer Care & Quick Links */}
        <div className="space-y-3">
          <h2 className="font-display text-sm font-bold tracking-wide text-foreground uppercase">
            Customer Care
          </h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/track-order" className="transition-colors hover:text-forest">
                Track Your Order
              </Link>
            </li>
            <li>
              <Link href="/search" className="transition-colors hover:text-forest">
                Browse Catalog
              </Link>
            </li>
            {infoPages.map((page) => (
              <li key={page.slug}>
                <Link
                  href={`/pages/${encodeURIComponent(page.slug)}`}
                  className="transition-colors hover:text-forest"
                >
                  {page.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 3: Policies */}
        <div className="space-y-3">
          <h2 className="font-display text-sm font-bold tracking-wide text-foreground uppercase">
            Policies
          </h2>
          {policyPages.length > 0 ? (
            <ul className="space-y-2 text-sm text-muted-foreground">
              {policyPages.map((page) => (
                <li key={page.slug}>
                  <Link
                    href={`/pages/${encodeURIComponent(page.slug)}`}
                    className="transition-colors hover:text-forest"
                  >
                    {page.title}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Store policies will appear here once published.
            </p>
          )}
        </div>

        {/* Column 4: Contact & Payment */}
        <div className="space-y-3">
          <h2 className="font-display text-sm font-bold tracking-wide text-foreground uppercase">
            Contact Us
          </h2>
          <ul className="space-y-2.5 text-sm text-muted-foreground">
            {supportPhone ? (
              <li className="flex items-start gap-2">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
                <a href={`tel:${supportPhone.replace(/\s+/g, '')}`} className="hover:text-forest">
                  {supportPhone}
                </a>
              </li>
            ) : null}
            {supportEmail ? (
              <li className="flex items-start gap-2">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
                <a href={`mailto:${supportEmail}`} className="break-all hover:text-forest">
                  {supportEmail}
                </a>
              </li>
            ) : null}
            {address ? (
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
                <span>{address}</span>
              </li>
            ) : null}
            {supportHours ? (
              <li className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
                <span>{supportHours}</span>
              </li>
            ) : null}
          </ul>

          <div className="pt-2">
            <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Payment Methods
            </p>
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground">
                Cash on Delivery (COD)
              </span>
              <span className="inline-flex items-center rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground">
                SSLCOMMERZ
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-border/80">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <p>
            &copy; {currentYear} {storeName}. All rights reserved.
          </p>
          <p>Prices in BDT (&#2547;)</p>
        </div>
      </div>
    </footer>
  );
}
