import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';
import { UnauthorizedError } from '../errors/AppError.js';

const verifyTypedToken = (token, { secret, expectedType, errorMessage, validateClaims }) => {
  try {
    const decoded = jwt.verify(token, secret);

    if (
      !decoded ||
      typeof decoded !== 'object' ||
      decoded.type !== expectedType ||
      !decoded.sub ||
      (validateClaims && !validateClaims(decoded))
    ) {
      throw new UnauthorizedError(errorMessage);
    }

    return decoded;
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    throw new UnauthorizedError(errorMessage);
  }
};

export const signAccessToken = (payload, { secret, expiresIn } = {}) => {
  const env = secret && expiresIn ? null : getEnv();
  const signingSecret = secret ?? env.JWT_ACCESS_SECRET;
  const tokenExpiry = expiresIn ?? env.ACCESS_TOKEN_EXPIRES_IN;

  return jwt.sign(
    {
      sub: String(payload.sub ?? payload.userId),
      role: payload.role,
      type: 'access',
    },
    signingSecret,
    { expiresIn: tokenExpiry }
  );
};

export const verifyAccessToken = (token, { secret } = {}) =>
  verifyTypedToken(token, {
    secret: secret ?? getEnv().JWT_ACCESS_SECRET,
    expectedType: 'access',
    errorMessage: 'Invalid or expired access token',
  });

export const signRefreshToken = (payload, { secret, expiresIn } = {}) => {
  const env = secret && expiresIn ? null : getEnv();
  const signingSecret = secret ?? env.JWT_REFRESH_SECRET;
  const tokenExpiry = expiresIn ?? `${env.REFRESH_TOKEN_TTL_DAYS}d`;

  // Unique jti ensures rotations within the same second never collide on tokenHash.
  return jwt.sign(
    {
      sub: String(payload.sub ?? payload.userId),
      familyId: payload.familyId,
      jti: payload.jti ?? crypto.randomUUID(),
      type: 'refresh',
    },
    signingSecret,
    { expiresIn: tokenExpiry }
  );
};

export const verifyRefreshToken = (token, { secret } = {}) =>
  verifyTypedToken(token, {
    secret: secret ?? getEnv().JWT_REFRESH_SECRET,
    expectedType: 'refresh',
    errorMessage: 'Invalid or expired refresh token',
    validateClaims: (decoded) => Boolean(decoded.familyId),
  });

export const hashToken = (token) => {
  if (!token || typeof token !== 'string') {
    throw new Error('Token string is required for hashing');
  }
  return crypto.createHash('sha256').update(token).digest('hex');
};

