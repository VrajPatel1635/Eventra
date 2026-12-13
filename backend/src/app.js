import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getDatabaseHealth } from './config/db.js';
import { getEnv } from './config/env.js';
import { ForbiddenError } from './errors/AppError.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import authRoutes from './routes/auth.js';
import bookingRoutes from './routes/booking.js';
import eventRoutes from './routes/event.js';

export const parseAllowedOrigins = (clientUrl) =>
  String(clientUrl)
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

export const createApp = ({ clientUrl } = {}) => {
  const allowedOrigins = parseAllowedOrigins(clientUrl ?? getEnv().CLIENT_URL);
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new ForbiddenError('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_req, res) => {
    const db = await getDatabaseHealth();
    const statusCode = db.connected ? 200 : 503;

    res.status(statusCode).json({
      status: db.connected ? 'ok' : 'error',
      database: db.status,
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/bookings', bookingRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

