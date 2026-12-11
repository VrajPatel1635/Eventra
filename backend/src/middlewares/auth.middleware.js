import { UnauthorizedError } from '../errors/AppError.js';
import { verifyAccessToken } from '../utils/jwt.js';

export const authenticate = (req, _res, next) => {
  const authHeader = req.get('authorization');
  if (!authHeader) {
    return next(new UnauthorizedError('Authentication required'));
  }

  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
    return next(new UnauthorizedError('Authentication required'));
  }

  try {
    const decoded = verifyAccessToken(parts[1]);
    req.user = {
      id: String(decoded.sub),
      role: decoded.role,
    };
    return next();
  } catch (err) {
    return next(err);
  }
};

