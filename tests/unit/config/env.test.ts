import { describe, expect, it } from 'vitest';
import { parsePublicEnv, parseServerEnv } from '@/config/env';

describe('config/env Zod validation', () => {
  it('parses valid public and server env values', () => {
    const pub = parsePublicEnv({
      NEXT_PUBLIC_SITE_URL: 'https://diano.store',
      NEXT_PUBLIC_API_BASE_PATH: '/api/proxy',
      NEXT_PUBLIC_SOCKET_URL: 'https://api.diano.store',
      NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: 'diano-cloud',
      NEXT_PUBLIC_ENABLE_PHONE_AUTH: 'false',
    });
    expect(pub.NEXT_PUBLIC_SITE_URL).toBe('https://diano.store');
    expect(pub.NEXT_PUBLIC_ENABLE_PHONE_AUTH).toBe(false);

    const srv = parseServerEnv({ API_BASE_URL: 'https://api.diano.store' });
    expect(srv.API_BASE_URL).toBe('https://api.diano.store');
  });

  it('fails fast with clear error when required env vars are missing or invalid', () => {
    expect(() =>
      parsePublicEnv({
        NEXT_PUBLIC_SITE_URL: 'not-a-url',
        NEXT_PUBLIC_API_BASE_PATH: 'api/proxy',
        NEXT_PUBLIC_SOCKET_URL: undefined,
      })
    ).toThrow(/Invalid public environment configuration/);

    expect(() => parseServerEnv({ API_BASE_URL: '' })).toThrow(
      /Invalid server environment configuration/
    );
  });
});
