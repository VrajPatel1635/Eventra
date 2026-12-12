import { Router } from 'express';
import { bookingController } from '../controllers/booking.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { myBookingsQuerySchema, objectIdParamSchema } from '../schemas/booking.js';

const router = Router();

router.get(
  '/me',
  authenticate,
  validate({ query: myBookingsQuerySchema }),
  bookingController.getMyBookings
);

router.post(
  '/:id/cancel',
  authenticate,
  validate({ params: objectIdParamSchema }),
  bookingController.cancelBooking
);

export default router;

