import { z } from 'zod';
import { EVENT_CATEGORY_VALUES } from '../constants/eventCategories.js';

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

    const trimmed = value.trim();
    if (!trimmed) {
      ctx.addIssue({ code: 'custom', message: 'Date and time is required' });
      return z.NEVER;
    }

    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({ code: 'custom', message: 'Invalid dateTime format' });
      return z.NEVER;
    }

    return parsed;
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

export const listEventsQuerySchema = z.object({
  includePast: optionalBooleanQueryParam,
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
