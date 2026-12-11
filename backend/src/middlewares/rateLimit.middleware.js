import { rateLimit } from 'express-rate-limit';

const AUTH_RATE_LIMIT_MESSAGE = 'Too many authentication attempts, please try again later';

export const createAuthRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  limit = 20,
  skip = () => process.env.NODE_ENV === 'test',
} = {}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip,
    handler: (_req, res) => {
      res.status(429).json({ message: AUTH_RATE_LIMIT_MESSAGE });
    },
  });

export const authRateLimiter = createAuthRateLimiter();

