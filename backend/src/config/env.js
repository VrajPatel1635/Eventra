import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_FILE_PATH = path.resolve(__dirname, '../../.env');

const booleanFromEnv = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
  }
  return value;
}, z.boolean({ message: 'Must be a boolean ("true" or "false")' }));

const isMongoUri = (uri) => /^mongodb(\+srv)?:\/\/.+/.test(uri);

const isValidHttpOrigin = (origin) => {
  try {
    const parsed = new URL(origin);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const emptyToUndefined = (value) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalString = (schema) => z.preprocess(emptyToUndefined, schema.optional());

const resolveDatabaseSelection = (data) => {
  if (data.NODE_ENV === 'test') {
    return { key: 'MONGO_DATABASE_URL_TEST', uri: data.MONGO_DATABASE_URL_TEST };
  }
  if (data.NODE_ENV === 'production') {
    return {
      key: 'MONGO_DATABASE_URL',
      uri: data.MONGO_DATABASE_URL ?? data.MONGO_DATABASE_URL_DEV,
    };
  }
  return { key: 'MONGO_DATABASE_URL_DEV', uri: data.MONGO_DATABASE_URL_DEV };
};

export const envSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    CLIENT_URL: z.string().trim().min(1).default('http://localhost:5173'),
    MONGO_DATABASE_URL: optionalString(z.string().trim()),
    MONGO_DATABASE_URL_DEV: optionalString(z.string().trim()),
    MONGO_DATABASE_URL_TEST: optionalString(z.string().trim()),
    JWT_ACCESS_SECRET: z
      .string({ message: 'JWT_ACCESS_SECRET is required' })
      .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    JWT_REFRESH_SECRET: z
      .string({ message: 'JWT_REFRESH_SECRET is required' })
      .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
    ACCESS_TOKEN_EXPIRES_IN: z.string().trim().min(1).default('15m'),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
    REFRESH_COOKIE_NAME: z.string().trim().min(1).default('refreshToken'),
    COOKIE_SECURE: booleanFromEnv.default(false),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    ADMIN_NAME: optionalString(z.string().trim().min(1)),
    ADMIN_EMAIL: optionalString(z.email()),
    ADMIN_PASSWORD: optionalString(z.string().min(8)),
  })
  .superRefine((data, ctx) => {
    const origins = data.CLIENT_URL.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);

    if (origins.length === 0 || !origins.every(isValidHttpOrigin)) {
      ctx.addIssue({
        code: 'custom',
        path: ['CLIENT_URL'],
        message: 'CLIENT_URL must contain valid http:// or https:// origin URL(s)',
      });
    }

    const { key: activeDbKey, uri: activeDbUri } = resolveDatabaseSelection(data);
    if (!activeDbUri || !isMongoUri(activeDbUri)) {
      ctx.addIssue({
        code: 'custom',
        path: [activeDbKey],
        message: `${activeDbKey} must be a valid MongoDB connection URI`,
      });
    }

    if (data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_REFRESH_SECRET must differ from JWT_ACCESS_SECRET',
      });
    }

    if (data.COOKIE_SAME_SITE === 'none' && !data.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true when COOKIE_SAME_SITE is "none"',
      });
    }
  });

let cachedEnv = null;

/**
 * Validates a raw environment dictionary against the strict backend contract.
 * Does not mutate or read from disk, making it safe for isolated unit tests.
 */
export const parseEnv = (rawEnv = process.env) => {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return Object.freeze(result.data);
};

export const loadEnv = ({ reload = false } = {}) => {
  if (cachedEnv && !reload) {
    return cachedEnv;
  }

  dotenv.config({ path: ENV_FILE_PATH, quiet: true });
  cachedEnv = parseEnv(process.env);
  return cachedEnv;
};

export const getEnv = () => loadEnv();

export const getDatabaseUri = (env = getEnv()) => resolveDatabaseSelection(env).uri;

