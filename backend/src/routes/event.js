import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import { eventController } from '../controllers/event.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createEventSchema } from '../schemas/event.js';

const router = Router();

router.post(
  '/',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate({ body: createEventSchema }),
  eventController.createEvent
);

export default router;

