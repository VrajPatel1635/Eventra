import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../src/errors/AppError.js';
import { createErrorHandler, notFoundHandler } from '../../src/middlewares/error.middleware.js';
import { validate } from '../../src/middlewares/validate.middleware.js';

const buildTestApp = (registerRoutes) => {
  const app = express();
  app.use(express.json());
  registerRoutes(app);
  app.use(notFoundHandler);
  app.use(createErrorHandler({ logger: { error: vi.fn() } }));
  return app;
};

describe('AppError hierarchy', () => {
  it('maps operational subclasses to expected HTTP status codes', () => {
    expect(new BadRequestError('Bad input')).toMatchObject({
      statusCode: 400,
      isOperational: true,
      name: 'BadRequestError',
    });
    expect(new UnauthorizedError('Auth required')).toMatchObject({
      statusCode: 401,
      isOperational: true,
      name: 'UnauthorizedError',
    });
    expect(new ForbiddenError('Admin only')).toMatchObject({
      statusCode: 403,
      isOperational: true,
      name: 'ForbiddenError',
    });
    expect(new NotFoundError('Missing event')).toMatchObject({
      statusCode: 404,
      isOperational: true,
      name: 'NotFoundError',
    });
    expect(new ConflictError('Duplicate code')).toMatchObject({
      statusCode: 409,
      isOperational: true,
      name: 'ConflictError',
    });
    expect(new AppError('Custom', 422)).toMatchObject({
      statusCode: 422,
      isOperational: true,
    });
  });
});

describe('Error handling middleware', () => {
  it('formats operational AppError with optional errors payload', async () => {
    const app = buildTestApp((a) => {
      a.get('/bad', () => {
        throw new BadRequestError('Invalid request', [{ field: 'tickets', message: 'Must be >= 1' }]);
      });
    });

    const res = await request(app).get('/bad');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      message: 'Invalid request',
      errors: [{ field: 'tickets', message: 'Must be >= 1' }],
    });
  });

  it('normalizes Mongoose CastError into 400 JSON response', async () => {
    const app = buildTestApp((a) => {
      a.get('/cast', () => {
        const err = new Error('Cast to ObjectId failed');
        err.name = 'CastError';
        err.path = 'id';
        throw err;
      });
    });

    const res = await request(app).get('/cast');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'Invalid id format' });
  });

  it('normalizes Mongo duplicate key error (11000) into 409 Conflict', async () => {
    const app = buildTestApp((a) => {
      a.get('/dup', () => {
        const err = new Error('E11000 duplicate key error');
        err.code = 11000;
        err.keyPattern = { eventCode: 1 };
        throw err;
      });
    });

    const res = await request(app).get('/dup');

    expect(res.status).toBe(409);
    expect(res.body.message).toContain('eventCode');
  });

  it('normalizes Mongoose ValidationError into 400 JSON response with field errors', async () => {
    const app = buildTestApp((a) => {
      a.get('/mongoose-invalid', () => {
        const err = new Error('Event validation failed');
        err.name = 'ValidationError';
        err.errors = {
          venue: { path: 'venue', message: 'Venue is required' },
        };
        throw err;
      });
    });

    const res = await request(app).get('/mongoose-invalid');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      message: 'Validation failed',
      errors: [{ field: 'venue', message: 'Venue is required' }],
    });
  });

  it('returns 400 for malformed JSON bodies without leaking parser internals', async () => {
    const app = buildTestApp((a) => {
      a.post('/echo', (req, res) => res.json(req.body));
    });

    const res = await request(app)
      .post('/echo')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'Malformed JSON request body' });
  });

  it('returns 413 when JSON payload exceeds configured limit', async () => {
    const app = express();
    app.use(express.json({ limit: '100b' }));
    app.post('/echo', (req, res) => res.json(req.body));
    app.use(createErrorHandler({ logger: { error: vi.fn() } }));

    const res = await request(app)
      .post('/echo')
      .send({ text: 'x'.repeat(300) });

    expect(res.status).toBe(413);
    expect(res.body).toEqual({ message: 'Request payload too large' });
  });

  it('masks unexpected non-operational errors behind generic 500 response', async () => {
    const logger = { error: vi.fn() };
    const app = express();
    app.get('/boom', () => {
      throw new Error('mongodb internal connection string secret');
    });
    app.use(createErrorHandler({ logger }));

    const res = await request(app).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: 'Internal server error' });
    expect(logger.error).toHaveBeenCalledTimes(1);
  });
});

describe('Zod validation middleware', () => {
  it('validates and transforms body, params, and query cleanly in Express 5', async () => {
    const schema = {
      params: z.object({ id: z.string().min(3) }),
      query: z.object({ page: z.coerce.number().int().positive() }),
      body: z.object({ name: z.string().trim().min(2) }),
    };

    const app = buildTestApp((a) => {
      a.post('/items/:id', validate(schema), (req, res) => {
        res.json({
          params: req.validated.params,
          query: req.validated.query,
          body: req.body,
        });
      });
    });

    const res = await request(app).post('/items/evt-1?page=2').send({ name: '  Jazz Night  ' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      params: { id: 'evt-1' },
      query: { page: 2 },
      body: { name: 'Jazz Night' },
    });
  });

  it('returns 400 with field-level issues when Zod validation fails', async () => {
    const schema = {
      body: z.object({
        tickets: z.number().int().positive(),
      }),
    };

    const app = buildTestApp((a) => {
      a.post('/book', validate(schema), (_req, res) => res.json({ ok: true }));
    });

    const res = await request(app).post('/book').send({ tickets: 0 });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation failed');
    expect(res.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: 'tickets',
          message: expect.any(String),
        }),
      ])
    );
  });
});
