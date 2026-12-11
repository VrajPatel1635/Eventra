import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import { eventController } from '../controllers/event.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createEventSchema,
  listEventsQuerySchema,
  objectIdParamSchema,
  searchEventsQuerySchema,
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

export default router;
