import { getServerEnv } from '@/config/env';
import { getCachedCategories } from '@/lib/api/shell-data';
import { resolveMediaUrl } from '@/lib/media/resolve-media-url';
import { CategoryIconStrip } from './category-icon-strip';

export async function CategoryStripSection() {
  const categories = await getCachedCategories();
  if (categories.length === 0) return null;

  const { API_BASE_URL } = getServerEnv();
  const prepared = categories.map((cat) => ({
    ...cat,
    resolvedImage: resolveMediaUrl(cat.image, { apiOrigin: API_BASE_URL }),
  }));

  return <CategoryIconStrip categories={prepared} />;
}
