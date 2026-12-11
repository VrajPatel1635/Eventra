const normalizeErrorOptions = (optionsOrErrors) => {
  if (Array.isArray(optionsOrErrors)) {
    return { errors: optionsOrErrors };
  }
  return optionsOrErrors ?? {};
};

export class AppError extends Error {
  constructor(message, statusCode = 500, optionsOrErrors = {}) {
    const options = normalizeErrorOptions(optionsOrErrors);
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = options.code ?? null;
    this.errors = options.errors;
    this.isOperational = options.isOperational ?? true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', optionsOrErrors = {}) {
    super(message, 400, optionsOrErrors);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized', optionsOrErrors = {}) {
    super(message, 401, optionsOrErrors);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden', optionsOrErrors = {}) {
    super(message, 403, optionsOrErrors);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', optionsOrErrors = {}) {
    super(message, 404, optionsOrErrors);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource conflict', optionsOrErrors = {}) {
    super(message, 409, optionsOrErrors);
  }
}

