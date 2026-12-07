import Image from 'next/image';
import Link from 'next/link';
import { getHomeBanners } from '../api/home-api';
import { buildCloudinaryUrl, IMAGE_BLUR_PLACEHOLDER } from '@/lib/media/cloudinary';
import { isSafeUrl } from '@/lib/validations/link-safety';
import { cn } from '@/lib/utils';

export async function SecondaryBannersSection() {
  const banners = await getHomeBanners('HOME_SECONDARY');
  if (banners.length === 0) return null;

  return (
    <section
      aria-label="Promotional highlights"
      data-testid="home-secondary-banners"
      className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6"
    >
      <div
        className={cn(
          'grid gap-4',
          banners.length === 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
        )}
      >
        {banners.slice(0, 2).map((banner) => {
          const safeHref = isSafeUrl(banner.linkUrl) ? banner.linkUrl!.trim() : null;
          const isExternal = safeHref ? /^https?:\/\//i.test(safeHref) : false;

          return (
            <div
              key={banner.id}
              className="relative aspect-[16/7] overflow-hidden rounded-2xl border border-border bg-mint/40 dark:ring-1 dark:ring-white/10"
            >
              <Image
                src={buildCloudinaryUrl(banner.desktopImage, { width: 960 })}
                alt={banner.altText || banner.title}
                fill
                loading="lazy"
                placeholder="blur"
                blurDataURL={IMAGE_BLUR_PLACEHOLDER}
                sizes={banners.length === 1 ? '(max-width: 768px) 100vw, 1280px' : '(max-width: 768px) 100vw, 50vw'}
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0e221b]/80 via-[#0e221b]/40 to-transparent" />
              <div className="absolute inset-0 flex flex-col justify-center p-6 sm:p-8">
                <h2 className="font-display text-xl font-extrabold text-white sm:text-2xl">
                  {banner.title}
                </h2>
                {banner.subtitle ? (
                  <p className="mt-1 max-w-md text-xs text-white/90 sm:text-sm">
                    {banner.subtitle}
                  </p>
                ) : null}
                {safeHref ? (
                  <div className="mt-3">
                    {isExternal ? (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center rounded-lg bg-forest px-4 text-xs font-semibold text-white hover:bg-forest/90"
                      >
                        {banner.ctaText || 'Explore'}
                      </a>
                    ) : (
                      <Link
                        href={safeHref}
                        prefetch={false}
                        className="inline-flex h-9 items-center rounded-lg bg-forest px-4 text-xs font-semibold text-white hover:bg-forest/90"
                      >
                        {banner.ctaText || 'Explore'}
                      </Link>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
