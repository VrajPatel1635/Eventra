import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { getEnv } from '../../src/config/env.js';
import { connectTestDatabase, disconnectTestDatabase } from '../setup/db.setup.js';

describe('Health and core HTTP integration', () => {
  let app;

  beforeAll(async () => {
    await connectTestDatabase();
    app = createApp();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('GET /api/health returns 200 and connected status against Atlas test DB', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      database: 'connected',
    });
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/nonexistent-route');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: 'Route not found' });
  });

  it('sets Helmet security headers and CORS credentials for configured origin', async () => {
    const clientUrl = getEnv().CLIENT_URL;
    const res = await request(app).get('/api/health').set('Origin', clientUrl);

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['access-control-allow-origin']).toBe(clientUrl);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('rejects requests from disallowed CORS origins with 403', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.example.com');

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ message: 'Origin not allowed by CORS' });
  });

  it('GET /api/health returns 503 when database is disconnected', async () => {
    await disconnectTestDatabase();
    try {
      const res = await request(app).get('/api/health');

      expect(res.status).toBe(503);
      expect(res.body).toEqual({
        status: 'error',
        database: 'disconnected',
      });
    } finally {
      await connectTestDatabase();
    }
  });
});

