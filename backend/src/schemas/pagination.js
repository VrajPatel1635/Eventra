import { z } from 'zod';
import { MAX_LIMIT } from '../utils/pagination.js';

export const emptyToUndefined = (value) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalPositiveIntQueryParam = (fieldLabel, { max } = {}) => {
  let schema = z
    .coerce.number({ message: `${fieldLabel} must be a whole number` })
    .finite(`${fieldLabel} must be a finite number`)
    .int(`${fieldLabel} must be a whole number`)
    .min(1, `${fieldLabel} must be at least 1`);

  if (max !== undefined) {
    schema = schema.max(max, `${fieldLabel} must be at most ${max}`);
  }

  return z.preprocess(emptyToUndefined, schema.optional());
};

export const paginationQueryFields = {
  page: optionalPositiveIntQueryParam('page'),
  limit: optionalPositiveIntQueryParam('limit', { max: MAX_LIMIT }),
};

export const paginationQuerySchema = z.object(paginationQueryFields);

