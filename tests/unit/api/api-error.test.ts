import { describe, expect, it } from 'vitest';
import axios, { type InternalAxiosRequestConfig } from 'axios';
import { ApiClientError, getFieldErrorMap } from '@/lib/api/api-error';
import { normalizeAxiosError } from '@/lib/api/browser-client';

describe('API error normalization & field error mapping', () => {
  it('maps Axios validation errors into ApiClientError and field map', () => {
    const axiosErr = new axios.AxiosError('Bad Request', '400', undefined, null, {
      status: 400,
      statusText: 'Bad Request',
      headers: { 'x-request-id': 'req-123' },
      config: {} as InternalAxiosRequestConfig,
      data: {
        success: false,
        statusCode: 400,
        message: 'Validation failed',
        errors: [
          { field: 'email', message: 'Invalid email address' },
          { field: 'password', message: 'Password too short' },
        ],
      },
    });

    const normalized = normalizeAxiosError(axiosErr);
    expect(normalized).toBeInstanceOf(ApiClientError);
    expect(normalized.statusCode).toBe(400);
    expect(normalized.message).toBe('Validation failed');
    expect(normalized.requestId).toBe('req-123');
    expect(getFieldErrorMap(normalized)).toEqual({
      email: 'Invalid email address',
      password: 'Password too short',
    });
  });

  it('normalizes unknown non-Axios errors safely', () => {
    const normalized = normalizeAxiosError(new Error('Boom'));
    expect(normalized.statusCode).toBe(500);
    expect(normalized.message).toBe('Boom');
    expect(getFieldErrorMap(normalized)).toEqual({});
  });
});
