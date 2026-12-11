import { ZodError } from 'zod';
import { AppError, NotFoundError } from '../errors/AppError.js';

const formatZodIssues = (issues) =>
  issues.map((issue) => ({
    field: issue.path.join('.') || 'root',
    message: issue.message,
  }));

const formatDuplicateKeyMessage = (err) => {
  const duplicateSource = err?.cause?.code === 11000 ? err.cause : err;
  const fields = Object.keys(duplicateSource.keyPattern || duplicateSource.keyValue || {});
  return fields.length > 0
    ? `${fields.join(', ')} already exists`
    : 'Duplicate resource already exists';
};

export const normalizeError = (err) => {
  if (err instanceof AppError) {
    return {
      statusCode: err.statusCode,
      body: {
        message: err.message,
        ...(Array.isArray(err.errors) && err.errors.length > 0 ? { errors: err.errors } : {}),
      },
      isUnexpected: false,
    };
  }

  if (err instanceof ZodError || (err?.name === 'ZodError' && Array.isArray(err.issues))) {
    return {
      statusCode: 400,
      body: {
        message: 'Validation failed',
        errors: formatZodIssues(err.issues),
      },
      isUnexpected: false,
    };
  }

  if (err?.name === 'CastError') {
    return {
      statusCode: 400,
      body: { message: `Invalid ${err.path || 'identifier'} format` },
      isUnexpected: false,
    };
  }

  if (err?.name === 'ValidationError' && err.errors && typeof err.errors === 'object') {
    const errors = Object.values(err.errors).map((entry) => ({
      field: entry.path || 'root',
      message: entry.message,
    }));
    return {
      statusCode: 400,
      body: { message: 'Validation failed', errors },
      isUnexpected: false,
    };
  }

  if (err?.code === 11000 || err?.cause?.code === 11000) {
    return {
      statusCode: 409,
      body: { message: formatDuplicateKeyMessage(err) },
      isUnexpected: false,
    };
  }

  if (err?.type === 'entity.too.large') {
    return {
      statusCode: 413,
      body: { message: 'Request payload too large' },
      isUnexpected: false,
    };
  }

  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err?.status === 400 && 'body' in err)) {
    return {
      statusCode: 400,
      body: { message: 'Malformed JSON request body' },
      isUnexpected: false,
    };
  }

  return {
    statusCode: 500,
    body: { message: 'Internal server error' },
    isUnexpected: true,
  };
};

export const notFoundHandler = (_req, _res, next) => {
  next(new NotFoundError('Route not found'));
};

export const createErrorHandler = ({ logger = console } = {}) => {
  return (err, _req, res, next) => {
    if (res.headersSent) {
      return next(err);
    }

    const { statusCode, body, isUnexpected } = normalizeError(err);

    if (isUnexpected) {
      logger.error('Unhandled error:', err);
    }

    return res.status(statusCode).json(body);
  };
};

export const errorHandler = createErrorHandler();

