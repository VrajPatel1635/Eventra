import { describe, expect, it } from 'vitest';
import { UnauthorizedError } from '../../src/errors/AppError.js';
import {
  getClearRefreshCookieOptions,
  getRefreshCookieName,
  getRefreshCookieOptions,
} from '../../src/utils/cookie.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../../src/utils/jwt.js';
import { escapeRegex } from '../../src/utils/regex.js';

const TEST_ACCESS_SECRET = 'x'.repeat(64);
const TEST_REFRESH_SECRET = 'y'.repeat(64);

describe('JWT and token hashing utilities', () => {
  it('signs and verifies an access token carrying sub and role', () => {
    const token = signAccessToken(
      { sub: 'user-123', role: 'user' },
      { secret: TEST_ACCESS_SECRET, expiresIn: '15m' }
    );

    const decoded = verifyAccessToken(token, { secret: TEST_ACCESS_SECRET });

    expect(decoded.sub).toBe('user-123');
    expect(decoded.role).toBe('user');
    expect(decoded.type).toBe('access');
  });

  it('rejects a refresh token presented as an access token even if secrets match', () => {
    const refresh = signRefreshToken(
      { sub: 'user-123', familyId: 'fam-1' },
      { secret: TEST_ACCESS_SECRET, expiresIn: '7d' }
    );

    expect(() => verifyAccessToken(refresh, { secret: TEST_ACCESS_SECRET })).toThrow();
  });

  it('signs unique refresh tokens even when generated within the same second', () => {
    const first = signRefreshToken(
      { sub: 'user-123', familyId: 'fam-1' },
      { secret: TEST_REFRESH_SECRET, expiresIn: '7d' }
    );
    const second = signRefreshToken(
      { sub: 'user-123', familyId: 'fam-1' },
      { secret: TEST_REFRESH_SECRET, expiresIn: '7d' }
    );

    expect(first).not.toBe(second);

    const decodedFirst = verifyRefreshToken(first, { secret: TEST_REFRESH_SECRET });
    const decodedSecond = verifyRefreshToken(second, { secret: TEST_REFRESH_SECRET });
    expect(decodedFirst.jti).not.toBe(decodedSecond.jti);
    expect(decodedFirst.familyId).toBe('fam-1');
  });

  it('throws UnauthorizedError for tampered or invalid access and refresh tokens', () => {
    const token = signAccessToken(
      { sub: 'user-123', role: 'user' },
      { secret: TEST_ACCESS_SECRET, expiresIn: '15m' }
    );

    expect(() => verifyAccessToken(`${token}tamper`, { secret: TEST_ACCESS_SECRET })).toThrow(
      UnauthorizedError
    );
    expect(() => verifyRefreshToken('malformed.token', { secret: TEST_REFRESH_SECRET })).toThrow(
      UnauthorizedError
    );
  });

  it('hashes tokens deterministically with SHA-256 hex without returning raw token', () => {
    const raw = 'sample.jwt.token';
    const digestA = hashToken(raw);
    const digestB = hashToken(raw);

    expect(digestA).toBe(digestB);
    expect(digestA).toMatch(/^[a-f0-9]{64}$/);
    expect(digestA).not.toContain(raw);
  });
});

describe('Cookie utilities', () => {
  const sampleEnv = {
    REFRESH_COOKIE_NAME: 'refreshToken',
    REFRESH_TOKEN_TTL_DAYS: 7,
    COOKIE_SECURE: false,
    COOKIE_SAME_SITE: 'lax',
  };

  it('builds httpOnly refresh cookie options from environment config', () => {
    expect(getRefreshCookieName(sampleEnv)).toBe('refreshToken');
    expect(getRefreshCookieOptions(sampleEnv)).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/api/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  });

  it('builds clear-cookie options matching security attributes without maxAge', () => {
    const clearOptions = getClearRefreshCookieOptions({
      ...sampleEnv,
      COOKIE_SECURE: true,
      COOKIE_SAME_SITE: 'none',
    });

    expect(clearOptions).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/api/auth',
    });
    expect(clearOptions).not.toHaveProperty('maxAge');
  });
});

describe('Regex utilities', () => {
  it('escapes regex metacharacters so user search strings match literally', () => {
    const raw = 'Rock (Live) [VIP] *2027* + a?b^c$d{1}|e\\f.g';
    const escaped = escapeRegex(raw);
    const pattern = new RegExp(escaped, 'i');

    expect(pattern.test(raw)).toBe(true);
    expect(pattern.test('Rock Live VIP 2027')).toBe(false);
    expect(escapeRegex('simple query')).toBe('simple query');
  });
});

