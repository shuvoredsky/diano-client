import { NextResponse, type NextRequest } from 'next/server';
import { getServerEnv } from '@/config/env';

/**
 * Same-Origin Next.js API Proxy (`/api/proxy/[...path]`).
 *
 * Security & Cookie Architecture:
 * 1. Makes `diano_cart_token` and `diano_checkout_secret` first-party HttpOnly cookies on the
 *    storefront origin (preventing Safari/Brave third-party cookie blocking on Vercel + Render).
 * 2. Eliminates GAP-C3 cross-origin CORS preflight failures on `x-guest-token` during guest
 *    payment status verification (`GET /api/v1/payments/:orderId/status`).
 * 3. Strictly allowlists customer/public API prefixes (never proxies `/admin/*` or `/internal/*`).
 * 4. Enforces same-origin CSRF checks (`Sec-Fetch-Site` + `Origin === Host`) on mutating methods.
 */

const ALLOWED_PREFIXES = [
  'public/',
  'categories',
  'products',
  'flash-sales',
  'shipping/',
  'cart',
  'wishlist',
  'checkout/',
  'orders',
  'payments/',
  'reasons',
  'customers/me',
  'notifications',
  'auth/forgot-password',
  'auth/reset-password',
  'auth/verify-email',
  'auth/change-password',
  'auth/login-history',
] as const;

const FORWARDED_REQUEST_HEADERS = [
  'authorization',
  'content-type',
  'accept',
  'idempotency-key',
  'x-cart-token',
  'x-checkout-secret',
  'x-guest-token',
  'x-request-id',
] as const;

const FIRST_PARTY_COOKIES = ['diano_cart_token', 'diano_checkout_secret'] as const;

function isAllowedPath(segments: string[]): boolean {
  if (!segments || segments.length === 0) return false;

  for (const seg of segments) {
    let decoded = seg;
    try {
      decoded = decodeURIComponent(seg);
    } catch {
      return false;
    }
    if (
      !decoded ||
      decoded === '.' ||
      decoded === '..' ||
      decoded.includes('..') ||
      decoded.includes('/') ||
      decoded.includes('\\') ||
      /[\u0000-\u001F\u007F]/.test(decoded)
    ) {
      return false;
    }
  }

  const joinedPath = segments.join('/');
  if (/(?:^|\/)(?:admin|internal)(?:\/|$)/i.test(joinedPath)) {
    return false;
  }

  return ALLOWED_PREFIXES.some(
    (prefix) => joinedPath === prefix.replace(/\/$/, '') || joinedPath.startsWith(prefix)
  );
}

function checkSameOriginCsrf(request: NextRequest): NextResponse | null {
  if (request.method === 'GET' || request.method === 'HEAD') {
    return null;
  }

  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite === 'cross-site') {
    return NextResponse.json(
      { success: false, statusCode: 403, message: 'Cross-site request blocked by CSRF protection' },
      { status: 403 }
    );
  }

  const origin = request.headers.get('origin');
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const requestHost = request.headers.get('host') || request.nextUrl.host;
      if (originHost !== requestHost) {
        return NextResponse.json(
          { success: false, statusCode: 403, message: 'Cross-origin request blocked by CSRF protection' },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { success: false, statusCode: 403, message: 'Invalid Origin header' },
        { status: 403 }
      );
    }
  }

  return null;
}

function extractCookieValue(setCookies: string[], name: string): string | null {
  for (const header of setCookies) {
    const match = new RegExp(`(?:^|\\s)${name}=([^;]+)`).exec(header);
    if (match?.[1] !== undefined) {
      return decodeURIComponent(match[1]);
    }
  }
  return null;
}

async function handleProxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;
  const segments = path ?? [];
  const joinedPath = segments.join('/');

  if (!isAllowedPath(segments)) {
    return NextResponse.json(
      { success: false, statusCode: 404, message: 'Unsupported storefront proxy endpoint' },
      { status: 404 }
    );
  }

  const csrfError = checkSameOriginCsrf(request);
  if (csrfError) return csrfError;

  const { API_BASE_URL } = getServerEnv();
  const targetUrl = new URL(`${API_BASE_URL.replace(/\/$/, '')}/api/v1/${joinedPath}`);
  request.nextUrl.searchParams.forEach((value, key) => {
    targetUrl.searchParams.append(key, value);
  });

  const upstreamHeaders = new Headers();
  for (const headerName of FORWARDED_REQUEST_HEADERS) {
    const val = request.headers.get(headerName);
    if (val) upstreamHeaders.set(headerName, val);
  }

  // Forward first-party guest cookies to diano-server
  const cookiePairs: string[] = [];
  for (const name of FIRST_PARTY_COOKIES) {
    const val = request.cookies.get(name)?.value;
    if (val) cookiePairs.push(`${name}=${encodeURIComponent(val)}`);
  }
  if (cookiePairs.length > 0) {
    upstreamHeaders.set('cookie', cookiePairs.join('; '));
  }

  // GAP-C28 bridge: forward HttpOnly guest cookie as x-guest-token for payment endpoints
  const checkoutSecretCookie = request.cookies.get('diano_checkout_secret')?.value;
  const cartTokenCookie = request.cookies.get('diano_cart_token')?.value;
  if (joinedPath.startsWith('payments/') && !upstreamHeaders.has('x-guest-token')) {
    const guestVal = checkoutSecretCookie || cartTokenCookie;
    if (guestVal) upstreamHeaders.set('x-guest-token', guestVal);
  }

  const userAgent = request.headers.get('user-agent');
  if (userAgent) upstreamHeaders.set('user-agent', userAgent);

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  let body: BodyInit | undefined = hasBody ? await request.arrayBuffer() : undefined;

  // GAP-C27 bridge: inject guestSecretToken from HttpOnly cookie on POST /orders when absent
  if (
    joinedPath === 'orders' &&
    request.method === 'POST' &&
    checkoutSecretCookie &&
    body instanceof ArrayBuffer &&
    body.byteLength > 0
  ) {
    try {
      const parsed = JSON.parse(new TextDecoder().decode(body)) as Record<string, unknown>;
      if (!parsed.guestSecretToken) {
        parsed.guestSecretToken = checkoutSecretCookie;
        body = JSON.stringify(parsed);
      }
    } catch {
      // Leave non-JSON body untouched
    }
  }

  const upstreamRes = await fetch(targetUrl.toString(), {
    method: request.method,
    headers: upstreamHeaders,
    body: body && (typeof body === 'string' ? body.length > 0 : body.byteLength > 0) ? body : undefined,
    cache: 'no-store',
  });

  const responseContentType = upstreamRes.headers.get('content-type') || 'application/json';
  const resBuffer = await upstreamRes.arrayBuffer();
  const nextRes = new NextResponse(resBuffer, {
    status: upstreamRes.status,
    headers: { 'content-type': responseContentType },
  });

  for (const exposed of ['x-request-id', 'x-cart-token', 'x-checkout-secret', 'content-disposition']) {
    const val = upstreamRes.headers.get(exposed);
    if (val) nextRes.headers.set(exposed, val);
  }

  // Relay guest cart & checkout cookies onto the storefront origin as first-party HttpOnly cookies
  const getSetCookie = (upstreamRes.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  const setCookies = typeof getSetCookie === 'function' ? getSetCookie.call(upstreamRes.headers) : [];
  const isProd = process.env.NODE_ENV === 'production';

  const cartToken = extractCookieValue(setCookies, 'diano_cart_token');
  if (cartToken) {
    nextRes.cookies.set('diano_cart_token', cartToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/api/proxy',
      maxAge: 30 * 24 * 60 * 60,
    });
  }

  const checkoutSecret = extractCookieValue(setCookies, 'diano_checkout_secret');
  if (checkoutSecret) {
    nextRes.cookies.set('diano_checkout_secret', checkoutSecret, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/api/proxy',
      maxAge: 2 * 60 * 60,
    });
  }

  return nextRes;
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
