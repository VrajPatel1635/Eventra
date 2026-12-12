import { z } from 'zod';
import { EVENT_CATEGORY_VALUES } from '../constants/eventCategories.js';
import { emptyToUndefined, paginationQueryFields } from './pagination.js';

export const eventCodeField = z
  .string({ message: 'Event code is required' })
  .trim()
  .min(1, 'Event code is required')
  .max(32, 'Event code must be at most 32 characters')
  .transform((code) => code.toUpperCase());

export const eventNameField = z
  .string({ message: 'Event name is required' })
  .trim()
  .min(1, 'Event name is required')
  .max(160, 'Event name must be at most 160 characters');

export const eventVenueField = z
  .string({ message: 'Venue is required' })
  .trim()
  .min(1, 'Venue is required')
  .max(200, 'Venue must be at most 200 characters');

export const eventCategoryField = z
  .string({ message: 'Category is required' })
  .trim()
  .toLowerCase()
  .pipe(
    z.enum(EVENT_CATEGORY_VALUES, {
      message: `Category must be one of: ${EVENT_CATEGORY_VALUES.join(', ')}`,
    })
  );

const parseIsoDateString = (raw, ctx, { endOfDay = false, emptyMessage = 'Invalid date format' } = {}) => {
  const trimmed = raw.trim();
  if (!trimmed) {
    ctx.addIssue({ code: 'custom', message: emptyMessage });
    return z.NEVER;
  }

  if (/^\d+$/.test(trimmed)) {
    ctx.addIssue({ code: 'custom', message: 'Invalid date format' });
    return z.NEVER;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    ctx.addIssue({ code: 'custom', message: 'Invalid date format' });
    return z.NEVER;
  }

  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    parsed.setUTCHours(23, 59, 59, 999);
  }

  return parsed;
};

export const eventDateTimeField = z
  .union([z.string({ message: 'Date and time is required' }), z.date()])
  .transform((value, ctx) => {
    if (value instanceof Date) {
      if (Number.isNaN(value.getTime())) {
        ctx.addIssue({ code: 'custom', message: 'Invalid dateTime format' });
        return z.NEVER;
      }
      return value;
    }

    return parseIsoDateString(value, ctx, { emptyMessage: 'Date and time is required' });
  });

export const ticketPriceField = z
  .number({ message: 'Ticket price must be a number' })
  .finite('Ticket price must be a finite number')
  .min(0, 'Ticket price cannot be negative');

export const seatsAvailableField = z
  .number({ message: 'Available seats must be a number' })
  .int('Available seats must be a whole number')
  .min(0, 'Available seats cannot be negative');

export const objectIdField = z
  .string({ message: 'Valid ID is required' })
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid identifier format');

export const objectIdParamSchema = z.object({
  id: objectIdField,
});

const optionalBooleanQueryParam = z.preprocess((value) => {
  if (value === undefined) return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
  }
  return value;
}, z.boolean({ message: 'Must be true or false' }).optional());

const optionalDateQueryParam = ({ endOfDay = false } = {}) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .transform((value, ctx) => parseIsoDateString(value, ctx, { endOfDay }))
      .optional()
  );

const optionalPriceQueryParam = z.preprocess(
  emptyToUndefined,
  z
    .coerce.number({ message: 'Price must be a valid number' })
    .finite('Price must be a finite number')
    .min(0, 'Price cannot be negative')
    .optional()
);

export const listEventsQuerySchema = z.object({
  includePast: optionalBooleanQueryParam,
  ...paginationQueryFields,
});

export const searchEventsQuerySchema = z
  .object({
    name: z.preprocess(emptyToUndefined, z.string().trim().max(160).optional()),
    venue: z.preprocess(emptyToUndefined, z.string().trim().max(200).optional()),
    category: z.preprocess(emptyToUndefined, eventCategoryField.optional()),
    startDate: optionalDateQueryParam(),
    endDate: optionalDateQueryParam({ endOfDay: true }),
    minPrice: optionalPriceQueryParam,
    maxPrice: optionalPriceQueryParam,
    ...paginationQueryFields,
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate.getTime() > data.endDate.getTime()) {
      ctx.addIssue({
        code: 'custom',
        path: ['startDate'],
        message: 'startDate cannot be after endDate',
      });
    }

    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['minPrice'],
        message: 'minPrice cannot be greater than maxPrice',
      });
    }
  });

export const createEventSchema = z.object({
  eventCode: eventCodeField,
  name: eventNameField,
  venue: eventVenueField,
  category: eventCategoryField,
  dateTime: eventDateTimeField,
  ticketPrice: ticketPriceField,
  seatsAvailable: seatsAvailableField,
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const addSeatsSchema = z.object({
  seats: z
    .number({ message: 'Seats must be a number' })
    .int('Seats must be a whole number')
    .min(1, 'Seats must be at least 1'),
});
