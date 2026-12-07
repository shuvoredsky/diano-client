import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';
import { getPublicEnv } from '@/config/env';
import { clearAccessToken, getAccessToken, setAccessToken } from '@/lib/auth/token-store';
import { emitSessionExpired, emitTokenRefreshed } from '@/lib/auth/auth-events';
import { ApiClientError, type ApiErrorResponse, type ApiSuccessResponse } from './api-error';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

interface RefreshPayload {
  accessToken: string;
}

let isRefreshing = false;
let pendingQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

function flushPendingQueue(error: unknown, newToken: string | null = null): void {
  for (const item of pendingQueue) {
    if (error || !newToken) {
      item.reject(error);
    } else {
      item.resolve(newToken);
    }
  }
  pendingQueue = [];
}

const AUTH_SYNC_CHANNEL = 'diano_client_auth_sync';
let broadcastChannel: BroadcastChannel | null = null;

if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
  try {
    broadcastChannel = new BroadcastChannel(AUTH_SYNC_CHANNEL);
    broadcastChannel.onmessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; token?: string; returnTo?: string } | null;
      if (data?.type === 'TOKEN_REFRESHED' && typeof data.token === 'string') {
        setAccessToken(data.token);
        emitTokenRefreshed(data.token);
      } else if (data?.type === 'SESSION_EXPIRED') {
        clearAccessToken();
        emitSessionExpired(data.returnTo);
      }
    };
  } catch {
    broadcastChannel = null;
  }
}

function broadcastAuthEvent(
  payload: { type: 'TOKEN_REFRESHED'; token: string } | { type: 'SESSION_EXPIRED'; returnTo?: string }
): void {
  try {
    broadcastChannel?.postMessage(payload);
  } catch {
    // Ignore cross-context broadcast errors
  }
}

export function normalizeAxiosError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error;
  }

  if (axios.isCancel(error)) {
    return new ApiClientError({
      message: 'Request was canceled',
      statusCode: 499,
      isCanceled: true,
    });
  }

  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<ApiErrorResponse>;
    const statusCode = axiosErr.response?.status ?? 500;
    const data = axiosErr.response?.data;
    const message =
      (data && typeof data.message === 'string' && data.message) ||
      axiosErr.message ||
      'An unexpected network error occurred';

    return new ApiClientError({
      message,
      statusCode,
      errors: data?.errors,
      requestId:
        data?.requestId ??
        (axiosErr.response?.headers?.['x-request-id'] as string | undefined),
    });
  }

  return new ApiClientError({
    message: error instanceof Error ? error.message : 'Unknown API error',
    statusCode: 500,
  });
}

export async function executeTokenRefresh(): Promise<string> {
  const performRefresh = async (): Promise<string> => {
    const response = await axios.post<ApiSuccessResponse<RefreshPayload>>(
      '/api/auth/refresh',
      {},
      { withCredentials: true, timeout: 15000 }
    );
    const refreshedToken = response.data.data?.accessToken;
    if (!refreshedToken) {
      throw new ApiClientError({ message: 'Refresh did not return an access token', statusCode: 401 });
    }
    setAccessToken(refreshedToken);
    emitTokenRefreshed(refreshedToken);
    broadcastAuthEvent({ type: 'TOKEN_REFRESHED', token: refreshedToken });
    return refreshedToken;
  };

  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('diano_client_token_refresh', async () => performRefresh());
  }

  return performRefresh();
}

function createBrowserClient(): AxiosInstance {
  const instance = axios.create({
    baseURL: getPublicEnv().NEXT_PUBLIC_API_BASE_PATH,
    withCredentials: true,
    timeout: 20000,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  instance.interceptors.request.use((config) => {
    const token = getAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  instance.interceptors.response.use(
    (response) => response,
    async (error: unknown) => {
      if (!axios.isAxiosError(error) || !error.config) {
        return Promise.reject(normalizeAxiosError(error));
      }

      const originalConfig = error.config as RetryableRequestConfig;
      const status = error.response?.status;
      const url = originalConfig.url ?? '';

      const isAuthEndpoint =
        url.includes('/auth/login') ||
        url.includes('/auth/register') ||
        url.includes('/auth/refresh');

      if (status === 401 && !originalConfig._retry && !isAuthEndpoint && getAccessToken()) {
        if (isRefreshing) {
          return new Promise<string>((resolve, reject) => {
            pendingQueue.push({ resolve, reject });
          }).then((newToken) => {
            originalConfig.headers.Authorization = `Bearer ${newToken}`;
            return instance(originalConfig);
          });
        }

        originalConfig._retry = true;
        isRefreshing = true;

        try {
          const newToken = await executeTokenRefresh();
          flushPendingQueue(null, newToken);
          originalConfig.headers.Authorization = `Bearer ${newToken}`;
          return instance(originalConfig);
        } catch (refreshError) {
          flushPendingQueue(refreshError, null);
          clearAccessToken();
          emitSessionExpired();
          broadcastAuthEvent({ type: 'SESSION_EXPIRED' });
          return Promise.reject(normalizeAxiosError(refreshError));
        } finally {
          isRefreshing = false;
        }
      }

      return Promise.reject(normalizeAxiosError(error));
    }
  );

  return instance;
}

export const browserAxios = createBrowserClient();

export const api = {
  get: async <T>(url: string, config?: AxiosRequestConfig): Promise<ApiSuccessResponse<T>> => {
    const res = await browserAxios.get<ApiSuccessResponse<T>>(url, config);
    return res.data;
  },
  post: async <T, D = unknown>(
    url: string,
    data?: D,
    config?: AxiosRequestConfig
  ): Promise<ApiSuccessResponse<T>> => {
    const res = await browserAxios.post<ApiSuccessResponse<T>>(url, data, config);
    return res.data;
  },
  patch: async <T, D = unknown>(
    url: string,
    data?: D,
    config?: AxiosRequestConfig
  ): Promise<ApiSuccessResponse<T>> => {
    const res = await browserAxios.patch<ApiSuccessResponse<T>>(url, data, config);
    return res.data;
  },
  put: async <T, D = unknown>(
    url: string,
    data?: D,
    config?: AxiosRequestConfig
  ): Promise<ApiSuccessResponse<T>> => {
    const res = await browserAxios.put<ApiSuccessResponse<T>>(url, data, config);
    return res.data;
  },
  delete: async <T = null>(url: string, config?: AxiosRequestConfig): Promise<ApiSuccessResponse<T>> => {
    const res = await browserAxios.delete<ApiSuccessResponse<T>>(url, config);
    return res.data;
  },
};
