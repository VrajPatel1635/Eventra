import { Router } from 'express';
import { bookingController } from '../controllers/booking.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { objectIdParamSchema } from '../schemas/booking.js';

const router = Router();

router.get('/me', authenticate, bookingController.getMyBookings);

router.post(
  '/:id/cancel',
  authenticate,
  validate({ params: objectIdParamSchema }),
  bookingController.cancelBooking
);

export default router;

