/**
 * Injects Cloudinary `f_auto,q_auto,w_<width>` transformations into res.cloudinary.com URLs.
 * Non-Cloudinary URLs are returned unchanged.
 */
export function buildCloudinaryUrl(
  src: string,
  options: { width?: number; quality?: string } = {}
): string {
  if (!src || !src.includes('res.cloudinary.com') || !src.includes('/image/upload/')) {
    return src;
  }

  const transforms = ['f_auto', `q_${options.quality ?? 'auto'}`];
  if (options.width && options.width > 0) {
    transforms.push(`w_${Math.round(options.width)}`);
  }

  const marker = '/image/upload/';
  const idx = src.indexOf(marker);
  if (idx === -1) return src;

  const prefix = src.slice(0, idx + marker.length);
  const rest = src.slice(idx + marker.length);

  // Avoid duplicating transforms if already present
  if (rest.startsWith('f_auto')) {
    return src;
  }

  return `${prefix}${transforms.join(',')}/${rest}`;
}

export const IMAGE_BLUR_PLACEHOLDER =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMCIgaGVpZ2h0PSIxMCI+PHJlY3Qgd2lkdGg9IjEwIiBoZWlnaHQ9IjEwIiBmaWxsPSIjZGNlZmUzIi8+PC9zdmc+';
