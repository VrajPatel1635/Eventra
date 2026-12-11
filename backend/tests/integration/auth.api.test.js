import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { getEnv } from '../../src/config/env.js';
import { ROLES } from '../../src/constants/roles.js';
import { RefreshToken } from '../../src/models/refreshToken.js';
import { User } from '../../src/models/user.js';
import * as authRepository from '../../src/repositories/auth.repository.js';
import { seedAdmin } from '../../src/scripts/seedAdmin.js';
import { getRefreshCookieName } from '../../src/utils/cookie.js';
import { hashToken, signRefreshToken, verifyAccessToken } from '../../src/utils/jwt.js';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/db.setup.js';
import {
  buildLoginPayload,
  buildRegisterPayload,
  extractCookieMap,
  seedTestUser,
} from '../setup/testHelpers.js';

describe('Auth API integration — POST /api/auth/register', () => {
  let app;

  beforeAll(async () => {
    await connectTestDatabase();
    app = createApp();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('registers a valid user, hashes password in Atlas, issues access JWT and httpOnly refresh cookie', async () => {
    const payload = buildRegisterPayload();

    const res = await request(app).post('/api/auth/register').send(payload);

    expect(res.status).toBe(201);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.refreshToken).toBeUndefined();
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: payload.name,
      email: payload.email,
      role: ROLES.USER,
      createdAt: expect.any(String),
    });
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.passwordHash).toBeUndefined();

    const accessPayload = verifyAccessToken(res.body.accessToken);
    expect(accessPayload.sub).toBe(res.body.user.id);
    expect(accessPayload.role).toBe(ROLES.USER);

    const cookieName = getRefreshCookieName();
    const setCookieHeaders = res.headers['set-cookie'] ?? [];
    const cookies = extractCookieMap(setCookieHeaders);
    const refreshCookie = setCookieHeaders.find((header) => header.startsWith(`${cookieName}=`));
    expect(refreshCookie).toBeDefined();
    expect(refreshCookie).toMatch(/HttpOnly/i);
    expect(refreshCookie).toMatch(/Path=\/api\/auth/i);
    expect(cookies[cookieName]).toBeTruthy();

    const savedUser = await User.findById(res.body.user.id).select('+passwordHash');
    expect(savedUser).not.toBeNull();
    expect(savedUser.passwordHash).not.toBe(payload.password);
    expect(await bcrypt.compare(payload.password, savedUser.passwordHash)).toBe(true);

    const savedRefresh = await RefreshToken.findOne({ user: savedUser._id });
    expect(savedRefresh).not.toBeNull();
    expect(savedRefresh.tokenHash).toBe(hashToken(cookies[cookieName]));
    expect(savedRefresh.revokedAt).toBeNull();
    expect(savedRefresh.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('prevents privilege escalation by forcing role to "user" even if admin is submitted', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(buildRegisterPayload({ role: 'admin' }));

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe(ROLES.USER);

    const savedUser = await User.findById(res.body.user.id);
    expect(savedUser.role).toBe(ROLES.USER);
  });

  it('rejects duplicate email case-insensitively with 409 Conflict', async () => {
    await request(app)
      .post('/api/auth/register')
      .send(buildRegisterPayload({ email: 'alice@example.com' }));

    const duplicateRes = await request(app)
      .post('/api/auth/register')
      .send(buildRegisterPayload({ email: '  ALICE@Example.com  ' }));

    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.body.message).toMatch(/already exists/i);
    expect(await User.countDocuments()).toBe(1);
  });

  it('rejects invalid email, empty name, and short password with 400 validation errors', async () => {
    const badInputs = [
      buildRegisterPayload({ email: 'not-an-email' }),
      buildRegisterPayload({ name: '   ' }),
      buildRegisterPayload({ password: 'short' }),
      { email: 'only@example.com' },
    ];

    for (const payload of badInputs) {
      const res = await request(app).post('/api/auth/register').send(payload);
      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Validation failed');
      expect(Array.isArray(res.body.errors)).toBe(true);
      expect(res.body.errors.length).toBeGreaterThan(0);
    }

    expect(await User.countDocuments()).toBe(0);
  });
});

describe('Auth API integration — POST /api/auth/login & GET /api/auth/me', () => {
  let app;

  beforeAll(async () => {
    await connectTestDatabase();
    app = createApp();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('logs in with valid credentials, selects passwordHash in Atlas, and issues access JWT + httpOnly refresh cookie', async () => {
    const { user: seeded } = await seedTestUser({
      name: 'Alice Walker',
      email: 'alice@example.com',
      password: 'Password123!',
      role: ROLES.ADMIN,
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send(buildLoginPayload({ email: '  ALICE@Example.com ', password: 'Password123!' }));

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.refreshToken).toBeUndefined();
    expect(res.body.user).toEqual({
      id: String(seeded._id),
      name: 'Alice Walker',
      email: 'alice@example.com',
      role: ROLES.ADMIN,
      createdAt: expect.any(String),
    });
    expect(res.body.user.passwordHash).toBeUndefined();

    const claims = verifyAccessToken(res.body.accessToken);
    expect(claims.sub).toBe(String(seeded._id));
    expect(claims.role).toBe(ROLES.ADMIN);

    const cookieName = getRefreshCookieName();
    const setCookieHeaders = res.headers['set-cookie'] ?? [];
    const cookies = extractCookieMap(setCookieHeaders);
    const refreshCookie = setCookieHeaders.find((header) => header.startsWith(`${cookieName}=`));
    expect(refreshCookie).toBeDefined();
    expect(refreshCookie).toMatch(/HttpOnly/i);
    expect(cookies[cookieName]).toBeTruthy();

    const savedRefresh = await RefreshToken.findOne({ user: seeded._id });
    expect(savedRefresh).not.toBeNull();
    expect(savedRefresh.tokenHash).toBe(hashToken(cookies[cookieName]));
  });

  it('returns identical generic 401 Invalid credentials for unknown email and wrong password', async () => {
    await seedTestUser({ email: 'alice@example.com', password: 'Password123!' });

    const missingEmailRes = await request(app)
      .post('/api/auth/login')
      .send(buildLoginPayload({ email: 'unknown@example.com' }));
    const wrongPassRes = await request(app)
      .post('/api/auth/login')
      .send(buildLoginPayload({ email: 'alice@example.com', password: 'WrongPassword!' }));

    expect(missingEmailRes.status).toBe(401);
    expect(missingEmailRes.body).toEqual({ message: 'Invalid credentials' });
    expect(wrongPassRes.status).toBe(401);
    expect(wrongPassRes.body).toEqual({ message: 'Invalid credentials' });
    expect(await RefreshToken.countDocuments()).toBe(0);
  });

  it('rejects malformed login payloads with 400 validation errors', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'bad-email', password: '' });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation failed');
    expect(res.body.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('GET /api/auth/me returns safe authenticated user for valid Bearer JWT', async () => {
    const registerRes = await request(app)
      .post('/api/auth/register')
      .send(buildRegisterPayload());

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${registerRes.body.accessToken}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body).toEqual({
      user: registerRes.body.user,
    });
    expect(meRes.body.user.passwordHash).toBeUndefined();
  });

  it('GET /api/auth/me rejects missing or invalid Bearer tokens with 401', async () => {
    const missingRes = await request(app).get('/api/auth/me');
    const invalidRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-real-jwt');

    expect(missingRes.status).toBe(401);
    expect(invalidRes.status).toBe(401);
  });

  it('GET /api/auth/me returns 401 when the user account no longer exists in Atlas', async () => {
    const registerRes = await request(app)
      .post('/api/auth/register')
      .send(buildRegisterPayload());
    await User.deleteOne({ _id: registerRes.body.user.id });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${registerRes.body.accessToken}`);

    expect(meRes.status).toBe(401);
  });
});

describe('Auth API integration — POST /api/auth/refresh, POST /api/auth/logout & seedAdmin', () => {
  let app;

  beforeAll(async () => {
    await connectTestDatabase();
    app = createApp();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('POST /api/auth/refresh rotates refresh cookie, revokes old token hash with replacedByTokenHash, and issues new accessToken', async () => {
    const cookieName = getRefreshCookieName();
    const registerRes = await request(app)
      .post('/api/auth/register')
      .send(buildRegisterPayload());

    const initialCookies = extractCookieMap(registerRes.headers['set-cookie']);
    const firstToken = initialCookies[cookieName];

    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${cookieName}=${firstToken}`);

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.accessToken).toEqual(expect.any(String));
    expect(refreshRes.body.user).toEqual(registerRes.body.user);
    expect(refreshRes.body.refreshToken).toBeUndefined();

    const rotatedCookies = extractCookieMap(refreshRes.headers['set-cookie']);
    const secondToken = rotatedCookies[cookieName];
    expect(secondToken).toBeTruthy();
    expect(secondToken).not.toBe(firstToken);

    const oldDoc = await RefreshToken.findOne({ tokenHash: hashToken(firstToken) });
    const newDoc = await RefreshToken.findOne({ tokenHash: hashToken(secondToken) });

    expect(oldDoc).not.toBeNull();
    expect(oldDoc.revokedAt).toBeInstanceOf(Date);
    expect(oldDoc.replacedByTokenHash).toBe(hashToken(secondToken));

    expect(newDoc).not.toBeNull();
    expect(newDoc.revokedAt).toBeNull();
    expect(newDoc.familyId).toBe(oldDoc.familyId);

    const claims = verifyAccessToken(refreshRes.body.accessToken);
    expect(claims.sub).toBe(registerRes.body.user.id);
  });

  it('detects refresh token replay, revokes the entire familyId chain, and rejects both old and new tokens with 401', async () => {
    const cookieName = getRefreshCookieName();
    const registerRes = await request(app)
      .post('/api/auth/register')
      .send(buildRegisterPayload());

    const firstToken = extractCookieMap(registerRes.headers['set-cookie'])[cookieName];

    const rotateRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${cookieName}=${firstToken}`);
    expect(rotateRes.status).toBe(200);

    const secondToken = extractCookieMap(rotateRes.headers['set-cookie'])[cookieName];

    // Replay the already-rotated first token
    const replayRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${cookieName}=${firstToken}`);
    expect(replayRes.status).toBe(401);

    const familyDocs = await RefreshToken.find({ user: registerRes.body.user.id });
    expect(familyDocs).toHaveLength(2);
    expect(familyDocs.every((doc) => doc.revokedAt !== null)).toBe(true);

    // Even the previously valid rotated token is now unusable
    const postBreachRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${cookieName}=${secondToken}`);
    expect(postBreachRes.status).toBe(401);
  });

  it('POST /api/auth/refresh rejects missing, tampered, or expired refresh cookies with 401', async () => {
    const cookieName = getRefreshCookieName();

    const missingRes = await request(app).post('/api/auth/refresh');
    expect(missingRes.status).toBe(401);

    const tamperedRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${cookieName}=not.a.valid.jwt`);
    expect(tamperedRes.status).toBe(401);

    const { user } = await seedTestUser({ email: 'expired@example.com' });
    const expiredJwt = signRefreshToken(
      { sub: String(user._id), familyId: 'fam-expired-test' },
      { secret: getEnv().JWT_REFRESH_SECRET, expiresIn: '-1s' }
    );
    await RefreshToken.create({
      user: user._id,
      tokenHash: hashToken(expiredJwt),
      familyId: 'fam-expired-test',
      expiresAt: new Date(Date.now() - 1000),
    });

    const expiredRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${cookieName}=${expiredJwt}`);
    expect(expiredRes.status).toBe(401);
  });

  it('POST /api/auth/logout revokes the token family in Atlas and clears the refresh cookie', async () => {
    const cookieName = getRefreshCookieName();
    const registerRes = await request(app)
      .post('/api/auth/register')
      .send(buildRegisterPayload());
    const refreshToken = extractCookieMap(registerRes.headers['set-cookie'])[cookieName];

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', `${cookieName}=${refreshToken}`);

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.message).toMatch(/logged out/i);

    const clearHeader = (logoutRes.headers['set-cookie'] ?? []).find((h) =>
      h.startsWith(`${cookieName}=`)
    );
    expect(clearHeader).toBeDefined();
    expect(clearHeader).toMatch(new RegExp(`^${cookieName}=;`));

    const storedToken = await RefreshToken.findOne({ tokenHash: hashToken(refreshToken) });
    expect(storedToken.revokedAt).toBeInstanceOf(Date);

    const followUpRefresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${cookieName}=${refreshToken}`);
    expect(followUpRefresh.status).toBe(401);
  });

  it('POST /api/auth/logout returns 200 and clears cookie even when cookie is missing or invalid', async () => {
    const cookieName = getRefreshCookieName();

    const noCookieRes = await request(app).post('/api/auth/logout');
    expect(noCookieRes.status).toBe(200);
    expect((noCookieRes.headers['set-cookie'] ?? []).some((h) => h.startsWith(`${cookieName}=`))).toBe(
      true
    );

    const invalidCookieRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', `${cookieName}=tampered.jwt`);
    expect(invalidCookieRes.status).toBe(200);
  });

  it('seedAdmin creates an admin idempotently in Atlas who can log in', async () => {
    const adminEnv = {
      ADMIN_NAME: 'Eventra Root Admin',
      ADMIN_EMAIL: 'root.admin@eventra.local',
      ADMIN_PASSWORD: 'RootAdminPassword!123',
    };

    const firstRun = await seedAdmin({ env: adminEnv, authRepository });
    const secondRun = await seedAdmin({ env: adminEnv, authRepository });

    expect(firstRun.action).toBe('created');
    expect(secondRun.action).toBe('unchanged');
    expect(await User.countDocuments({ email: 'root.admin@eventra.local' })).toBe(1);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: adminEnv.ADMIN_EMAIL,
      password: adminEnv.ADMIN_PASSWORD,
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe(ROLES.ADMIN);
  });
});
