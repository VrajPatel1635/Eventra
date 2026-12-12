import {
  BOOKING_STATUS,
  CANCELLATION_ACTORS,
  REFUND_STATUS,
} from '../constants/bookingStatus.js';
import { Booking } from '../models/booking.js';
import { executePaginatedQuery } from '../utils/pagination.js';

export const createBooking = (bookingData) => Booking.create(bookingData);

export const findBookingsByUser = (userId, { pagination = null } = {}) =>
  executePaginatedQuery(
    Booking,
    { user: userId },
    {
      sort: { bookedAt: -1, _id: -1 },
      populate: 'event',
      pagination,
    }
  );

export const findBookingsByEvent = (eventId) =>
  Booking.find({ event: eventId })
    .sort({ bookedAt: -1, _id: -1 })
    .populate('user', 'name email');

export const findBookingById = (id) => Booking.findById(id);

const buildCancellationUpdate = ({
  cancelledAt,
  cancelledBy,
  cancellationReason,
  refundStatus,
}) => ({
  $set: {
    status: BOOKING_STATUS.CANCELLED,
    cancelledBy,
    cancellationReason,
    cancelledAt,
    ...(refundStatus !== undefined ? { refundStatus } : {}),
    refundedAt: null,
  },
});

export const cancelConfirmedBooking = (
  bookingId,
  userId,
  {
    cancelledAt = new Date(),
    cancelledBy = CANCELLATION_ACTORS.USER,
    cancellationReason = 'Cancelled by user',
    refundStatus = REFUND_STATUS.NOT_APPLICABLE,
  } = {}
) =>
  Booking.findOneAndUpdate(
    {
      _id: bookingId,
      user: userId,
      status: BOOKING_STATUS.CONFIRMED,
    },
    buildCancellationUpdate({ cancelledAt, cancelledBy, cancellationReason, refundStatus }),
    { returnDocument: 'after' }
  );

export const cancelConfirmedBookingsForEvent = async (
  eventId,
  {
    cancelledAt = new Date(),
    cancelledBy = CANCELLATION_ACTORS.ADMIN,
    cancellationReason = 'Event cancelled by admin',
  } = {}
) => {
  const [paidResult, freeResult] = await Promise.all([
    Booking.updateMany(
      {
        event: eventId,
        status: BOOKING_STATUS.CONFIRMED,
        totalPrice: { $gt: 0 },
      },
      buildCancellationUpdate({
        cancelledAt,
        cancelledBy,
        cancellationReason,
        refundStatus: REFUND_STATUS.PENDING,
      })
    ),
    Booking.updateMany(
      {
        event: eventId,
        status: BOOKING_STATUS.CONFIRMED,
        totalPrice: { $lte: 0 },
      },
      buildCancellationUpdate({
        cancelledAt,
        cancelledBy,
        cancellationReason,
        refundStatus: REFUND_STATUS.NOT_APPLICABLE,
      })
    ),
  ]);

  return {
    acknowledged: Boolean(paidResult.acknowledged && freeResult.acknowledged),
    matchedCount: (paidResult.matchedCount ?? 0) + (freeResult.matchedCount ?? 0),
    modifiedCount: (paidResult.modifiedCount ?? 0) + (freeResult.modifiedCount ?? 0),
  };
};

export const markPendingRefundsProcessedForEvent = (eventId, { refundedAt = new Date() } = {}) =>
  Booking.updateMany(
    {
      event: eventId,
      status: BOOKING_STATUS.CANCELLED,
      refundStatus: REFUND_STATUS.PENDING,
    },
    {
      $set: {
        refundStatus: REFUND_STATUS.PROCESSED,
        refundedAt,
      },
    }
  );
