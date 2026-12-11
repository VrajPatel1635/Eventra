import { ForbiddenError, UnauthorizedError } from '../errors/AppError.js';

export const requireRole = (...allowedRoles) => {
  const roles = allowedRoles.flat();
  if (roles.length === 0) {
    throw new Error('requireRole requires at least one allowed role');
  }

  return (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }

    if (!roles.includes(req.user.role)) {
      return next(new ForbiddenError('Forbidden: insufficient permissions'));
    }

    return next();
  };
};

