export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  message: string;
  errors?: ApiFieldError[];
  requestId?: string;
  timestamp?: string;
}

export interface ApiPaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiSuccessResponse<T> {
  success: true;
  statusCode: number;
  message: string;
  data: T;
  meta?: {
    pagination?: ApiPaginationMeta;
    requestId?: string;
    timestamp?: string;
  };
  timestamp?: string;
}

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly errors?: ApiFieldError[];
  public readonly requestId?: string;
  public readonly isCanceled: boolean;

  constructor(params: {
    message: string;
    statusCode: number;
    errors?: ApiFieldError[];
    requestId?: string;
    isCanceled?: boolean;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.statusCode = params.statusCode;
    this.errors = params.errors;
    this.requestId = params.requestId;
    this.isCanceled = Boolean(params.isCanceled);
  }
}

export function isApiClientError(err: unknown): err is ApiClientError {
  return err instanceof ApiClientError;
}

export function getFieldErrorMap(error: unknown): Record<string, string> {
  if (!isApiClientError(error) || !Array.isArray(error.errors)) {
    return {};
  }
  const map: Record<string, string> = {};
  for (const item of error.errors) {
    if (item.field && item.message && !map[item.field]) {
      map[item.field] = item.message;
    }
  }
  return map;
}
