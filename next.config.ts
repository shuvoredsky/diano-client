import type { NextConfig } from 'next';
import bundleAnalyzer from '@next/bundle-analyzer';

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
});

function getConnectSources(): string {
  const sources = [
    "'self'",
    'https://res.cloudinary.com',
    'http://localhost:*',
    'ws://localhost:*',
    'wss://localhost:*',
  ];

  if (process.env.NEXT_PUBLIC_SOCKET_URL) {
    try {
      const origin = new URL(process.env.NEXT_PUBLIC_SOCKET_URL).origin;
      sources.push(origin);
      sources.push(origin.replace(/^http/, 'ws'));
    } catch {
      // ignore invalid URL during build
    }
  }

  return Array.from(new Set(sources)).join(' ');
}

const isProdHttps =
  process.env.NODE_ENV === 'production' &&
  (process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https://') ?? false);

const scriptSrc =
  process.env.NODE_ENV === 'production'
    ? "script-src 'self' 'unsafe-inline';"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval';";

const contentSecurityPolicy = `
  default-src 'self';
  ${scriptSrc}
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob: https://res.cloudinary.com http://localhost:* http://127.0.0.1:*;
  font-src 'self' data:;
  connect-src ${getConnectSources()};
  object-src 'none';
  base-uri 'self';
  form-action 'self' https://sandbox.sslcommerz.com https://securepay.sslcommerz.com;
  frame-ancestors 'none';
  ${isProdHttps ? 'upgrade-insecure-requests;' : ''}
`
  .replace(/\s{2,}/g, ' ')
  .trim();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    dangerouslyAllowLocalIP:
      process.env.NODE_ENV !== 'production' || process.env.E2E_LOCAL_MOCK_IMAGES === '1',
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: '127.0.0.1',
        pathname: '/**',
      },
    ],
  },
  async headers() {
    const noStoreHeader = [
      { key: 'Cache-Control', value: 'private, no-store' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
    ];
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
          ...(isProdHttps
            ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
            : []),
        ],
      },
      { source: '/account/:path*', headers: noStoreHeader },
      { source: '/account', headers: noStoreHeader },
      { source: '/login', headers: noStoreHeader },
      { source: '/register', headers: noStoreHeader },
      { source: '/forgot-password', headers: noStoreHeader },
      { source: '/reset-password', headers: noStoreHeader },
      { source: '/verify-email', headers: noStoreHeader },
      { source: '/track-order', headers: noStoreHeader },
      { source: '/cart', headers: noStoreHeader },
      { source: '/checkout', headers: noStoreHeader },
      { source: '/checkout/:path*', headers: noStoreHeader },
      { source: '/payment/:path*', headers: noStoreHeader },
      { source: '/order/:path*', headers: noStoreHeader },
      { source: '/api/auth/:path*', headers: noStoreHeader },
      { source: '/api/proxy/:path*', headers: noStoreHeader },
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
