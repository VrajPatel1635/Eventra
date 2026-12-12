import { z } from 'zod';

export { objectIdParamSchema } from './event.js';
export { paginationQuerySchema as myBookingsQuerySchema } from './pagination.js';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ message: 'Ticket count must be a number' })
    .int('Ticket count must be a whole number')
    .min(1, 'Must book at least 1 ticket'),
});

