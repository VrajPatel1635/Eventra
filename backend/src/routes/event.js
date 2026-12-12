import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import { bookingController } from '../controllers/booking.js';
import { eventController } from '../controllers/event.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { bookTicketsSchema } from '../schemas/booking.js';
import {
  addSeatsSchema,
  createEventSchema,
  listEventsQuerySchema,
  objectIdParamSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../schemas/event.js';

const router = Router();

router.post(
  '/',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate({ body: createEventSchema }),
  eventController.createEvent
);

router.get(
  '/',
  authenticate,
  validate({ query: listEventsQuerySchema }),
  eventController.listEvents
);

// Registered before /:id so "search" is never parsed as an ObjectId param.
router.get(
  '/search',
  authenticate,
  validate({ query: searchEventsQuerySchema }),
  eventController.searchEvents
);

router.get(
  '/:id',
  authenticate,
  validate({ params: objectIdParamSchema }),
  eventController.getEventById
);

router.get(
  '/:id/bookings',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate({ params: objectIdParamSchema }),
  bookingController.getEventBookings
);

router.put(
  '/:id',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate({ params: objectIdParamSchema, body: updateEventSchema }),
  eventController.updateEvent
);

router.post(
  '/:id/add-seats',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate({ params: objectIdParamSchema, body: addSeatsSchema }),
  eventController.addSeats
);

router.post(
  '/:id/book',
  authenticate,
  validate({ params: objectIdParamSchema, body: bookTicketsSchema }),
  bookingController.bookTickets
);

router.post(
  '/:id/cancel',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate({ params: objectIdParamSchema }),
  eventController.cancelEvent
);

router.post(
  '/:id/process-refunds',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate({ params: objectIdParamSchema }),
  bookingController.processEventRefunds
);

router.delete(
  '/:id',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate({ params: objectIdParamSchema }),
  eventController.deleteEvent
);

export default router;
