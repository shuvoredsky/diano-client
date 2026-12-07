import { z } from 'zod';

const urlSchema = z.string().trim().url('Must be a valid URL');

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: urlSchema,
  NEXT_PUBLIC_API_BASE_PATH: z
    .string()
    .trim()
    .min(1, 'NEXT_PUBLIC_API_BASE_PATH is required')
    .refine((val) => val.startsWith('/'), 'NEXT_PUBLIC_API_BASE_PATH must start with "/"'),
  NEXT_PUBLIC_SOCKET_URL: urlSchema,
  NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: z.string().trim().optional().default(''),
  NEXT_PUBLIC_ENABLE_PHONE_AUTH: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
});

export const serverEnvSchema = z.object({
  API_BASE_URL: urlSchema,
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

function formatZodErrors(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('; ');
}

export function parsePublicEnv(raw: Record<string, string | undefined>): PublicEnv {
  const result = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SITE_URL: raw.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_API_BASE_PATH: raw.NEXT_PUBLIC_API_BASE_PATH,
    NEXT_PUBLIC_SOCKET_URL: raw.NEXT_PUBLIC_SOCKET_URL,
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: raw.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    NEXT_PUBLIC_ENABLE_PHONE_AUTH: raw.NEXT_PUBLIC_ENABLE_PHONE_AUTH,
  });

  if (!result.success) {
    throw new Error(`Invalid public environment configuration: ${formatZodErrors(result.error)}`);
  }

  return result.data;
}

export function parseServerEnv(raw: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse({
    API_BASE_URL: raw.API_BASE_URL,
  });

  if (!result.success) {
    throw new Error(`Invalid server environment configuration: ${formatZodErrors(result.error)}`);
  }

  return result.data;
}

let cachedPublicEnv: PublicEnv | null = null;
let cachedServerEnv: ServerEnv | null = null;

export function getPublicEnv(): PublicEnv {
  if (cachedPublicEnv) return cachedPublicEnv;

  const isDevOrTest = process.env.NODE_ENV !== 'production';
  cachedPublicEnv = parsePublicEnv({
    NEXT_PUBLIC_SITE_URL:
      process.env.NEXT_PUBLIC_SITE_URL ?? (isDevOrTest ? 'http://localhost:3000' : undefined),
    NEXT_PUBLIC_API_BASE_PATH:
      process.env.NEXT_PUBLIC_API_BASE_PATH ?? (isDevOrTest ? '/api/proxy' : undefined),
    NEXT_PUBLIC_SOCKET_URL:
      process.env.NEXT_PUBLIC_SOCKET_URL ?? (isDevOrTest ? 'http://localhost:5000' : undefined),
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    NEXT_PUBLIC_ENABLE_PHONE_AUTH: process.env.NEXT_PUBLIC_ENABLE_PHONE_AUTH,
  });

  return cachedPublicEnv;
}

export function getServerEnv(): ServerEnv {
  if (typeof window !== 'undefined') {
    throw new Error('getServerEnv() must only be called on the server');
  }
  if (cachedServerEnv) return cachedServerEnv;

  const isDevOrTest = process.env.NODE_ENV !== 'production';
  cachedServerEnv = parseServerEnv({
    API_BASE_URL: process.env.API_BASE_URL ?? (isDevOrTest ? 'http://localhost:5000' : undefined),
  });

  return cachedServerEnv;
}
