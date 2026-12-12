import { BOOKING_STATUS, CANCELLATION_ACTORS } from '../constants/bookingStatus.js';
import { Booking } from '../models/booking.js';

export const createBooking = (bookingData) => Booking.create(bookingData);

export const findBookingsByUser = (userId) =>
  Booking.find({ user: userId }).sort({ bookedAt: -1, _id: -1 }).populate('event');

export const findBookingById = (id) => Booking.findById(id);

const buildCancellationUpdate = ({ cancelledAt, cancelledBy, cancellationReason }) => ({
  $set: {
    status: BOOKING_STATUS.CANCELLED,
    cancelledBy,
    cancellationReason,
    cancelledAt,
  },
});

export const cancelConfirmedBooking = (
  bookingId,
  userId,
  {
    cancelledAt = new Date(),
    cancelledBy = CANCELLATION_ACTORS.USER,
    cancellationReason = 'Cancelled by user',
  } = {}
) =>
  Booking.findOneAndUpdate(
    {
      _id: bookingId,
      user: userId,
      status: BOOKING_STATUS.CONFIRMED,
    },
    buildCancellationUpdate({ cancelledAt, cancelledBy, cancellationReason }),
    { returnDocument: 'after' }
  );

export const cancelConfirmedBookingsForEvent = (
  eventId,
  {
    cancelledAt = new Date(),
    cancelledBy = CANCELLATION_ACTORS.ADMIN,
    cancellationReason = 'Event cancelled by admin',
  } = {}
) =>
  Booking.updateMany(
    {
      event: eventId,
      status: BOOKING_STATUS.CONFIRMED,
    },
    buildCancellationUpdate({ cancelledAt, cancelledBy, cancellationReason })
  );
