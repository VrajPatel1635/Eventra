import { describe, expect, it } from 'vitest';
import { getDatabaseUri, parseEnv } from '../../src/config/env.js';

const createValidEnv = (overrides = {}) => ({
  PORT: '5000',
  NODE_ENV: 'development',
  CLIENT_URL: 'http://localhost:5173',
  MONGO_DATABASE_URL_DEV: 'mongodb+srv://user:pass@cluster.example.net/eventra_dev?retryWrites=true&w=majority',
  MONGO_DATABASE_URL_TEST: 'mongodb+srv://user:pass@cluster.example.net/eventra_test?retryWrites=true&w=majority',
  JWT_ACCESS_SECRET: 'a'.repeat(64),
  JWT_REFRESH_SECRET: 'b'.repeat(64),
  ACCESS_TOKEN_EXPIRES_IN: '15m',
  REFRESH_TOKEN_TTL_DAYS: '7',
  REFRESH_COOKIE_NAME: 'refreshToken',
  COOKIE_SECURE: 'false',
  COOKIE_SAME_SITE: 'lax',
  ...overrides,
});

describe('Environment configuration validation', () => {
  it('parses valid environment variables and coerces types accurately', () => {
    const parsed = parseEnv(createValidEnv());

    expect(parsed.PORT).toBe(5000);
    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.REFRESH_TOKEN_TTL_DAYS).toBe(7);
    expect(parsed.COOKIE_SECURE).toBe(false);
    expect(parsed.COOKIE_SAME_SITE).toBe('lax');
  });

  it('parses COOKIE_SECURE string booleans without treating "false" as true', () => {
    const insecure = parseEnv(createValidEnv({ COOKIE_SECURE: 'false' }));
    const secure = parseEnv(createValidEnv({ COOKIE_SECURE: 'true' }));

    expect(insecure.COOKIE_SECURE).toBe(false);
    expect(secure.COOKIE_SECURE).toBe(true);
  });

  it('rejects invalid COOKIE_SECURE values', () => {
    expect(() => parseEnv(createValidEnv({ COOKIE_SECURE: 'invalid' }))).toThrow(/COOKIE_SECURE/);
  });

  it('throws a clear error when required JWT secrets are missing or too short', () => {
    const missingAccess = createValidEnv();
    delete missingAccess.JWT_ACCESS_SECRET;

    expect(() => parseEnv(missingAccess)).toThrow(/JWT_ACCESS_SECRET/);
    expect(() => parseEnv(createValidEnv({ JWT_REFRESH_SECRET: 'short' }))).toThrow(
      /JWT_REFRESH_SECRET/
    );
  });

  it('rejects identical access and refresh JWT secrets', () => {
    const sameSecret = 'c'.repeat(64);
    expect(() =>
      parseEnv(
        createValidEnv({
          JWT_ACCESS_SECRET: sameSecret,
          JWT_REFRESH_SECRET: sameSecret,
        })
      )
    ).toThrow(/JWT_REFRESH_SECRET/);
  });

  it('requires MONGO_DATABASE_URL_DEV outside test environment', () => {
    const envWithoutDevDb = createValidEnv({ NODE_ENV: 'development' });
    delete envWithoutDevDb.MONGO_DATABASE_URL_DEV;

    expect(() => parseEnv(envWithoutDevDb)).toThrow(/MONGO_DATABASE_URL_DEV/);
  });

  it('requires MONGO_DATABASE_URL_TEST when NODE_ENV is test', () => {
    const envWithoutTestDb = createValidEnv({ NODE_ENV: 'test' });
    delete envWithoutTestDb.MONGO_DATABASE_URL_TEST;

    expect(() => parseEnv(envWithoutTestDb)).toThrow(/MONGO_DATABASE_URL_TEST/);
  });

  it('rejects COOKIE_SAME_SITE="none" unless COOKIE_SECURE is true', () => {
    expect(() =>
      parseEnv(createValidEnv({ COOKIE_SAME_SITE: 'none', COOKIE_SECURE: 'false' }))
    ).toThrow(/COOKIE_SECURE/);
  });

  it('selects test database URI in test mode and dev database URI otherwise', () => {
    const testEnv = parseEnv(createValidEnv({ NODE_ENV: 'test' }));
    const devEnv = parseEnv(createValidEnv({ NODE_ENV: 'development' }));

    expect(getDatabaseUri(testEnv)).toBe(testEnv.MONGO_DATABASE_URL_TEST);
    expect(getDatabaseUri(devEnv)).toBe(devEnv.MONGO_DATABASE_URL_DEV);
  });

  it('treats blank optional ADMIN variables as undefined', () => {
    const parsed = parseEnv(
      createValidEnv({
        ADMIN_NAME: '',
        ADMIN_EMAIL: '   ',
        ADMIN_PASSWORD: '',
      })
    );

    expect(parsed.ADMIN_NAME).toBeUndefined();
    expect(parsed.ADMIN_EMAIL).toBeUndefined();
    expect(parsed.ADMIN_PASSWORD).toBeUndefined();
  });

  it('accepts MONGO_DATABASE_URL in production and selects it via getDatabaseUri', () => {
    const prodEnv = createValidEnv({
      NODE_ENV: 'production',
      MONGO_DATABASE_URL:
        'mongodb+srv://user:pass@cluster.example.net/eventra_prod?retryWrites=true&w=majority',
    });
    delete prodEnv.MONGO_DATABASE_URL_DEV;

    const parsed = parseEnv(prodEnv);
    expect(getDatabaseUri(parsed)).toBe(prodEnv.MONGO_DATABASE_URL);
  });

  it('falls back to MONGO_DATABASE_URL_DEV in production when MONGO_DATABASE_URL is omitted', () => {
    const prodEnv = parseEnv(createValidEnv({ NODE_ENV: 'production' }));
    expect(getDatabaseUri(prodEnv)).toBe(prodEnv.MONGO_DATABASE_URL_DEV);
  });

  it('requires a valid MongoDB URI in production and ignores MONGO_DATABASE_URL in test', () => {
    const emptyProd = createValidEnv({ NODE_ENV: 'production' });
    delete emptyProd.MONGO_DATABASE_URL_DEV;
    expect(() => parseEnv(emptyProd)).toThrow(/MONGO_DATABASE_URL/);

    const testWithProdOnly = createValidEnv({
      NODE_ENV: 'test',
      MONGO_DATABASE_URL:
        'mongodb+srv://user:pass@cluster.example.net/eventra_prod?retryWrites=true&w=majority',
    });
    delete testWithProdOnly.MONGO_DATABASE_URL_TEST;
    expect(() => parseEnv(testWithProdOnly)).toThrow(/MONGO_DATABASE_URL_TEST/);
  });
});

