import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Hind_Siliguri, Plus_Jakarta_Sans } from 'next/font/google';
import { Toaster } from 'sonner';
import { ThemeProvider } from '@/providers/theme-provider';
import { MotionProvider } from '@/providers/motion-provider';
import { StoreProvider } from '@/providers/store-provider';
import { QueryProvider } from '@/providers/query-provider';
import { SITE_CONFIG } from '@/config/site';
import './globals.css';

const hindSiliguri = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: `${SITE_CONFIG.brandName} — ${SITE_CONFIG.tagline}`,
    template: `%s | ${SITE_CONFIG.brandName}`,
  },
  description: 'Curated Bangladeshi apparel and lifestyle storefront by DIANO.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang={SITE_CONFIG.defaultLocale}
      suppressHydrationWarning
      className={`${hindSiliguri.variable} ${plusJakartaSans.variable}`}
    >
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <ThemeProvider>
          <MotionProvider>
            <StoreProvider>
              <QueryProvider>
                {children}
                <Toaster richColors position="top-right" />
              </QueryProvider>
            </StoreProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
