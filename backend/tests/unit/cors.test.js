import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp, parseAllowedOrigins } from '../../src/app.js';

describe('Deployment CORS origin normalization', () => {
  it('strips whitespace and trailing slashes from comma-separated CLIENT_URL entries', () => {
    expect(
      parseAllowedOrigins(' https://eventra.vercel.app/ , http://localhost:5173/// ')
    ).toEqual(['https://eventra.vercel.app', 'http://localhost:5173']);
  });

  it('allows browser Origin headers without trailing slash when CLIENT_URL has one', async () => {
    const app = createApp({
      clientUrl: 'https://eventra.vercel.app/, http://localhost:5173/',
    });

    const allowedRes = await request(app)
      .get('/api/nonexistent-route')
      .set('Origin', 'https://eventra.vercel.app');

    expect(allowedRes.status).toBe(404);
    expect(allowedRes.headers['access-control-allow-origin']).toBe('https://eventra.vercel.app');
    expect(allowedRes.headers['access-control-allow-credentials']).toBe('true');

    const blockedRes = await request(app)
      .get('/api/nonexistent-route')
      .set('Origin', 'https://evil.example.com');

    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body).toEqual({ message: 'Origin not allowed by CORS' });
  });
});

