import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../../src/constants/roles.js';
import { errorHandler } from '../../src/middlewares/error.middleware.js';
import { authenticate } from '../../src/middlewares/auth.middleware.js';
import { createAuthRateLimiter } from '../../src/middlewares/rateLimit.middleware.js';
import { requireRole } from '../../src/middlewares/role.middleware.js';
import { signAccessToken, signRefreshToken } from '../../src/utils/jwt.js';

const buildMiddlewareApp = (registerRoutes) => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  registerRoutes(app);
  app.use(errorHandler);
  return app;
};

describe('authenticate middleware', () => {
  it('rejects missing Authorization header with 401', async () => {
    const app = buildMiddlewareApp((a) => {
      a.get('/protected', authenticate, (_req, res) => res.json({ ok: true }));
    });

    const res = await request(app).get('/protected');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: 'Authentication required' });
  });

  it('rejects malformed or non-Bearer Authorization headers with 401', async () => {
    const app = buildMiddlewareApp((a) => {
      a.get('/protected', authenticate, (_req, res) => res.json({ ok: true }));
    });

    for (const header of ['Basic abc123', 'Bearer', 'Bearer   ', 'Bearer token extra']) {
      const res = await request(app).get('/protected').set('Authorization', header);
      expect(res.status).toBe(401);
    }
  });

  it('rejects expired or invalid access tokens and refresh tokens used as Bearer', async () => {
    const app = buildMiddlewareApp((a) => {
      a.get('/protected', authenticate, (_req, res) => res.json({ ok: true }));
    });

    const expiredAccess = signAccessToken(
      { sub: 'user-1', role: ROLES.USER },
      { expiresIn: '-1s' }
    );
    const refreshToken = signRefreshToken({ sub: 'user-1', familyId: 'fam-1' });

    for (const badToken of ['invalid.jwt.token', expiredAccess, refreshToken]) {
      const res = await request(app)
        .get('/protected')
        .set('Authorization', `Bearer ${badToken}`);
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ message: 'Invalid or expired access token' });
    }
  });

  it('attaches req.user with id and role when Bearer access token is valid', async () => {
    const app = buildMiddlewareApp((a) => {
      a.get('/protected', authenticate, (req, res) => res.json({ user: req.user }));
    });

    const accessToken = signAccessToken({ sub: 'user-42', role: ROLES.ADMIN });
    const res = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: { id: 'user-42', role: ROLES.ADMIN },
    });
  });
});

describe('requireRole RBAC middleware', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const app = buildMiddlewareApp((a) => {
      a.get('/admin-only', requireRole(ROLES.ADMIN), (_req, res) => res.json({ ok: true }));
    });

    const res = await request(app).get('/admin-only');

    expect(res.status).toBe(401);
  });

  it('rejects regular users on admin-only routes with 403 Forbidden', async () => {
    const app = buildMiddlewareApp((a) => {
      a.get('/admin-only', authenticate, requireRole(ROLES.ADMIN), (_req, res) =>
        res.json({ ok: true })
      );
    });

    const userToken = signAccessToken({ sub: 'user-1', role: ROLES.USER });
    const res = await request(app)
      .get('/admin-only')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ message: 'Forbidden: insufficient permissions' });
  });

  it('allows admin users through admin-only routes', async () => {
    const app = buildMiddlewareApp((a) => {
      a.get('/admin-only', authenticate, requireRole(ROLES.ADMIN), (req, res) =>
        res.json({ role: req.user.role })
      );
    });

    const adminToken = signAccessToken({ sub: 'admin-1', role: ROLES.ADMIN });
    const res = await request(app)
      .get('/admin-only')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ role: ROLES.ADMIN });
  });

  it('allows any matching role when multiple roles are permitted', async () => {
    const app = buildMiddlewareApp((a) => {
      a.get('/shared', authenticate, requireRole(ROLES.USER, ROLES.ADMIN), (req, res) =>
        res.json({ role: req.user.role })
      );
    });

    const userToken = signAccessToken({ sub: 'user-1', role: ROLES.USER });
    const res = await request(app).get('/shared').set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ role: ROLES.USER });
  });
});

describe('authRateLimiter middleware', () => {
  it('returns 429 JSON when configured request threshold is exceeded', async () => {
    const limiter = createAuthRateLimiter({
      windowMs: 60_000,
      limit: 2,
      skip: () => false,
    });
    const app = buildMiddlewareApp((a) => {
      a.post('/limited', limiter, (_req, res) => res.json({ ok: true }));
    });

    expect((await request(app).post('/limited')).status).toBe(200);
    expect((await request(app).post('/limited')).status).toBe(200);

    const blocked = await request(app).post('/limited');
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      message: 'Too many authentication attempts, please try again later',
    });
  });

  it('skips rate limiting by default in NODE_ENV=test so tests stay deterministic', async () => {
    const limiter = createAuthRateLimiter({ windowMs: 60_000, limit: 1 });
    const app = buildMiddlewareApp((a) => {
      a.post('/limited', limiter, (_req, res) => res.json({ ok: true }));
    });

    expect((await request(app).post('/limited')).status).toBe(200);
    expect((await request(app).post('/limited')).status).toBe(200);
    expect((await request(app).post('/limited')).status).toBe(200);
  });
});

