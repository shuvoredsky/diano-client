import { getHomeBanners } from '../api/home-api';
import { HeroCarousel } from './hero-carousel';

export async function HeroSection() {
  const banners = await getHomeBanners('HOME_HERO');
  if (banners.length === 0) return null;
  return <HeroCarousel banners={banners} />;
}
