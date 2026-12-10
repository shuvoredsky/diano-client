import { getServerEnv } from '@/config/env';
import { ApiClientError, type ApiErrorResponse, type ApiSuccessResponse } from './api-error';

export interface ServerFetchOptions {
  revalidate?: number | false;
  tags?: string[];
  cache?: RequestCache;
  headers?: Record<string, string>;
  searchParams?: Record<string, string | number | boolean | undefined | null>;
}

/**
 * Server-side fetch helper for Next.js RSC / ISR / SSR pages.
 * Calls `diano-server` directly over private/server network with Next.js cache tags & revalidate.
 */
export async function serverFetch<T>(
  path: string,
  options: ServerFetchOptions = {}
): Promise<ApiSuccessResponse<T>> {
  const { API_BASE_URL } = getServerEnv();
  const base = API_BASE_URL.replace(/\/$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  const url = new URL(`${base}/api/v1${normalizedPath}`);
  if (options.searchParams) {
    for (const [key, val] of Object.entries(options.searchParams)) {
      if (val !== undefined && val !== null && val !== '') {
        url.searchParams.set(key, String(val));
      }
    }
  }

  const bypassCacheForE2e =
    process.env.NODE_ENV !== 'production' && process.env.DISABLE_SERVER_FETCH_CACHE === '1';

  const nextOptions: NextFetchRequestConfig | undefined =
    !bypassCacheForE2e && (options.revalidate !== undefined || options.tags)
      ? {
          ...(options.revalidate !== undefined ? { revalidate: options.revalidate } : {}),
          ...(options.tags ? { tags: options.tags } : {}),
        }
      : undefined;

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...options.headers,
    },
    signal: AbortSignal.timeout(7000),
    ...(bypassCacheForE2e
      ? { cache: 'no-store' as const }
      : options.cache
        ? { cache: options.cache }
        : {}),
    ...(nextOptions ? { next: nextOptions } : {}),
  });

  const payload = (await response.json().catch(() => null)) as
    | ApiSuccessResponse<T>
    | ApiErrorResponse
    | null;

  if (!response.ok || !payload || !payload.success) {
    const errPayload = payload as ApiErrorResponse | null;
    throw new ApiClientError({
      message: errPayload?.message || `Server API request failed (${response.status})`,
      statusCode: response.status,
      errors: errPayload?.errors,
      requestId: errPayload?.requestId,
    });
  }

  return payload;
}

export interface CachedFetchOptions {
  revalidate: number | false;
  tags?: string[];
  searchParams?: ServerFetchOptions['searchParams'];
}

const PRIVATE_PATH_PREFIXES = [
  '/customers/me',
  '/orders',
  '/wishlist',
  '/cart',
  '/checkout',
  '/notifications',
  '/auth/',
  '/payments',
];

/**
 * Typed convenience wrapper for ISR/RSC cached GET requests directly against `API_BASE_URL`.
 * Enforces that private/authenticated endpoints are NEVER fetched via ISR/server cache.
 */
export async function getCached<T>(
  path: string,
  options: CachedFetchOptions
): Promise<ApiSuccessResponse<T>> {
  const normalized = (path.startsWith('/') ? path : `/${path}`).toLowerCase();
  if (PRIVATE_PATH_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    throw new Error(
      `Private/authenticated path "${path}" must never use getCached() / ISR cache. Use browser-client with TanStack Query instead.`
    );
  }
  return serverFetch<T>(path, {
    revalidate: options.revalidate,
    tags: options.tags,
    searchParams: options.searchParams,
  });
}
