const TARGETS = ['params', 'query', 'body'];

/**
 * Validates selected request parts against Zod schemas.
 * Express 5 defines `req.query` as a getter on IncomingMessage, so validated
 * values are stored in `req.validated` and shadowed safely as an own property.
 */
export const validate = (schemas = {}) => {
  return (req, _res, next) => {
    req.validated = req.validated ?? {};

    for (const target of TARGETS) {
      const schema = schemas[target];
      if (!schema) continue;

      const result = schema.safeParse(req[target]);
      if (!result.success) {
        return next(result.error);
      }

      req.validated[target] = result.data;

      if (target === 'query') {
        Object.defineProperty(req, 'query', {
          value: result.data,
          writable: true,
          configurable: true,
          enumerable: true,
        });
      } else {
        req[target] = result.data;
      }
    }

    return next();
  };
};

