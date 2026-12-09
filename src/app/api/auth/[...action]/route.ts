import { NextResponse, type NextRequest } from 'next/server';
import { getServerEnv } from '@/config/env';

const REFRESH_COOKIE_NAME = 'diano_refresh_token';
const REFRESH_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

const ALLOWED_ACTIONS: Record<string, readonly string[]> = {
  login: ['POST'],
  register: ['POST'],
  refresh: ['POST'],
  logout: ['POST'],
  'logout-all': ['POST'],
  me: ['GET', 'PATCH'],
};

function extractCookieToken(setCookieHeaders: string[], cookieName: string): string | null {
  for (const header of setCookieHeaders) {
    const match = new RegExp(`(?:^|\\s)${cookieName}=([^;]+)`).exec(header);
    if (match?.[1] !== undefined) {
      return decodeURIComponent(match[1]);
    }
  }
  return null;
}

/**
 * Recursively strips `refreshToken` from any JSON payload so it is NEVER exposed to browser JS.
 */
function stripRefreshToken(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripRefreshToken);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (key === 'refreshToken' || key === 'refresh_token') continue;
      out[key] = stripRefreshToken(val);
    }
    return out;
  }
  return value;
}

function jsonNoStore(body: unknown, status: number): NextResponse {
  const res = NextResponse.json(body, { status });
  res.headers.set('Cache-Control', 'private, no-store');
  return res;
}

async function handleAuthBff(
  request: NextRequest,
  context: { params: Promise<{ action: string[] }> }
): Promise<NextResponse> {
  const { action } = await context.params;
  const actionPath = (action ?? []).join('/');
  const allowedMethods = ALLOWED_ACTIONS[actionPath];

  if (!allowedMethods) {
    return jsonNoStore(
      {
        success: false,
        statusCode: 404,
        message: `Unsupported auth route: /api/auth/${actionPath}`,
      },
      404
    );
  }

  if (!allowedMethods.includes(request.method)) {
    return jsonNoStore(
      {
        success: false,
        statusCode: 405,
        message: `Method ${request.method} not allowed`,
      },
      405
    );
  }

  // CSRF defense on mutating methods
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const secFetchSite = request.headers.get('sec-fetch-site');
    if (secFetchSite === 'cross-site') {
      return jsonNoStore(
        { success: false, statusCode: 403, message: 'Cross-site request blocked' },
        403
      );
    }

    const origin = request.headers.get('origin');
    if (origin) {
      try {
        const originHost = new URL(origin).host;
        const requestHost = request.headers.get('host') || request.nextUrl.host;
        if (originHost !== requestHost) {
          return jsonNoStore(
            { success: false, statusCode: 403, message: 'Cross-origin request blocked' },
            403
          );
        }
      } catch {
        return jsonNoStore(
          { success: false, statusCode: 403, message: 'Malformed origin header' },
          403
        );
      }
    }
  }

  const incomingRefreshCookie = request.cookies.get(REFRESH_COOKIE_NAME)?.value;
  // Fast-path: if a guest calls /api/auth/refresh without a refresh cookie,
  // return 200 anonymous payload instead of 401 so browsers never log console errors on mount.
  if (actionPath === 'refresh' && !incomingRefreshCookie) {
    return jsonNoStore(
      {
        success: true,
        statusCode: 200,
        message: 'No active session',
        data: { accessToken: null, user: null },
      },
      200
    );
  }

  const { API_BASE_URL } = getServerEnv();
  const upstreamUrl = `${API_BASE_URL.replace(/\/$/, '')}/api/v1/auth/${actionPath}`;
  const isProd = process.env.NODE_ENV === 'production';

  const forwardHeaders: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };

  const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteOrigin) {
    forwardHeaders.Origin = siteOrigin;
  }

  const authHeader = request.headers.get('authorization');
  if (authHeader) forwardHeaders.Authorization = authHeader;

  const userAgent = request.headers.get('user-agent');
  if (userAgent) forwardHeaders['user-agent'] = userAgent;

  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) forwardHeaders['x-forwarded-for'] = forwardedFor;

  if (incomingRefreshCookie) {
    forwardHeaders.Cookie = `${REFRESH_COOKIE_NAME}=${encodeURIComponent(incomingRefreshCookie)}`;
  }

  let bodyText: string | undefined;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    bodyText = await request.text();
  }

  try {
    const upstreamRes = await fetch(upstreamUrl, {
      method: request.method,
      headers: forwardHeaders,
      body: bodyText && bodyText.length > 0 ? bodyText : undefined,
      cache: 'no-store',
    });

    const rawData: unknown = await upstreamRes.json().catch(() => ({
      success: false,
      statusCode: upstreamRes.status,
      message: 'Invalid JSON response from authentication service',
    }));

    const sanitizedData = stripRefreshToken(rawData);
    const nextRes = jsonNoStore(sanitizedData, upstreamRes.status);

    const setCookieHeaders =
      typeof upstreamRes.headers.getSetCookie === 'function'
        ? upstreamRes.headers.getSetCookie()
        : upstreamRes.headers.get('set-cookie')
          ? [upstreamRes.headers.get('set-cookie')!]
          : [];

    const rotatedToken = extractCookieToken(setCookieHeaders, REFRESH_COOKIE_NAME);

    if (
      actionPath === 'logout' ||
      actionPath === 'logout-all' ||
      (actionPath === 'refresh' && upstreamRes.status >= 400)
    ) {
      nextRes.cookies.set(REFRESH_COOKIE_NAME, '', {
        httpOnly: true,
        secure: isProd,
        sameSite: 'lax',
        path: '/api/auth',
        maxAge: 0,
      });
    } else if (rotatedToken) {
      nextRes.cookies.set(REFRESH_COOKIE_NAME, rotatedToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: 'lax',
        path: '/api/auth',
        maxAge: REFRESH_MAX_AGE_SECONDS,
      });
    }

    return nextRes;
  } catch {
    return jsonNoStore(
      { success: false, statusCode: 503, message: 'Authentication service unavailable' },
      503
    );
  }
}

export const GET = handleAuthBff;
export const POST = handleAuthBff;
export const PATCH = handleAuthBff;

