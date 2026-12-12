import { BadRequestError } from '../errors/AppError.js';

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

const assertValidPaginationValue = (value, fieldName, { max } = {}) => {
  if (!Number.isInteger(value) || value < 1) {
    throw new BadRequestError(`${fieldName} must be a positive whole number`);
  }

  if (max !== undefined && value > max) {
    throw new BadRequestError(`${fieldName} must be at most ${max}`);
  }
};

/**
 * Resolves optional pagination query options. Returns null when both page and
 * limit are omitted so unpaginated endpoints preserve legacy response shapes.
 */
export const resolvePagination = ({ page, limit } = {}) => {
  if (page === undefined && limit === undefined) {
    return null;
  }

  const resolvedPage = page ?? DEFAULT_PAGE;
  const resolvedLimit = limit ?? DEFAULT_LIMIT;

  assertValidPaginationValue(resolvedPage, 'page');
  assertValidPaginationValue(resolvedLimit, 'limit', { max: MAX_LIMIT });

  return {
    page: resolvedPage,
    limit: resolvedLimit,
    skip: (resolvedPage - 1) * resolvedLimit,
  };
};

export const buildPaginationMeta = ({ page, limit, total }) => ({
  page,
  limit,
  total,
  totalPages: total === 0 ? 0 : Math.ceil(total / limit),
});

/**
 * Executes a Mongoose find query unpaginated or as a skip/limit page paired
 * with a total document count when pagination is active.
 */
export const executePaginatedQuery = async (
  Model,
  filter,
  { sort, populate, select, pagination } = {}
) => {
  const buildFindQuery = () => {
    let query = Model.find(filter);
    if (sort) query = query.sort(sort);
    if (select) query = query.select(select);
    for (const entry of [populate].flat().filter(Boolean)) {
      query = query.populate(entry);
    }
    return query;
  };

  if (!pagination) {
    return buildFindQuery();
  }

  const [items, total] = await Promise.all([
    buildFindQuery().skip(pagination.skip).limit(pagination.limit),
    Model.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total,
    }),
  };
};

export const formatPaginatedResponse = (result, itemsKey, mapItem) => {
  if (Array.isArray(result)) {
    return { [itemsKey]: result.map(mapItem) };
  }

  return {
    [itemsKey]: result.items.map(mapItem),
    pagination: result.pagination,
  };
};

