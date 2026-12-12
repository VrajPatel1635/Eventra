import { describe, expect, it } from 'vitest';
import { BadRequestError, UnauthorizedError } from '../../src/errors/AppError.js';
import {
  buildPaginationMeta,
  DEFAULT_LIMIT,
  formatPaginatedResponse,
  MAX_LIMIT,
  resolvePagination,
} from '../../src/utils/pagination.js';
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

describe('Pagination utilities', () => {
  it('returns null when both page and limit are omitted', () => {
    expect(resolvePagination()).toBeNull();
    expect(resolvePagination({})).toBeNull();
  });

  it('defaults omitted side when only page or limit is provided and caps limit at MAX_LIMIT', () => {
    expect(MAX_LIMIT).toBe(100);
    expect(DEFAULT_LIMIT).toBe(20);
    expect(resolvePagination({ page: 3 })).toEqual({ page: 3, limit: 20, skip: 40 });
    expect(resolvePagination({ limit: 15 })).toEqual({ page: 1, limit: 15, skip: 0 });
    expect(resolvePagination({ page: 2, limit: 100 })).toEqual({ page: 2, limit: 100, skip: 100 });
  });

  it('throws BadRequestError for invalid page or limit exceeding MAX_LIMIT', () => {
    for (const invalid of [{ page: 0 }, { page: -1 }, { page: 1.5 }, { limit: 0 }, { limit: 101 }]) {
      expect(() => resolvePagination(invalid)).toThrow(BadRequestError);
    }
  });

  it('builds pagination metadata and formats paginated vs unpaginated responses', () => {
    expect(buildPaginationMeta({ page: 1, limit: 10, total: 0 })).toEqual({
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
    });
    expect(buildPaginationMeta({ page: 2, limit: 10, total: 25 })).toEqual({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
    });

    const mapper = (x) => ({ id: x });
    expect(formatPaginatedResponse(['a', 'b'], 'events', mapper)).toEqual({
      events: [{ id: 'a' }, { id: 'b' }],
    });
    expect(
      formatPaginatedResponse(
        { items: ['a'], pagination: { page: 2, limit: 1, total: 2, totalPages: 2 } },
        'bookings',
        mapper
      )
    ).toEqual({
      bookings: [{ id: 'a' }],
      pagination: { page: 2, limit: 1, total: 2, totalPages: 2 },
    });
  });
});

