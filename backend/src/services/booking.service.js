import {
  BOOKING_STATUS,
  CANCELLATION_ACTORS,
  REFUND_STATUS,
} from '../constants/bookingStatus.js';
import { EVENT_STATUS } from '../constants/eventStatus.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../errors/AppError.js';
import * as defaultBookingRepository from '../repositories/booking.repository.js';
import * as defaultEventRepository from '../repositories/event.repository.js';
import { formatPaginatedResponse, resolvePagination } from '../utils/pagination.js';
import { toEventDto } from './event.service.js';

export const BOOKING_CURRENCY = 'INR';

const roundCurrency = (amount) => Math.round((amount + Number.EPSILON) * 100) / 100;

const buildEventSnapshot = (event) => ({
  eventCode: event.eventCode,
  name: event.name,
  venue: event.venue,
  category: event.category,
  dateTime: event.dateTime,
  ticketPrice: event.ticketPrice,
});

const buildSafeUserSummary = (user) => ({
  id: String(user._id ?? user.id),
  name: user.name,
  email: user.email,
});

const summarizeEventBookings = (bookings) => {
  const summary = {
    confirmedCount: 0,
    cancelledCount: 0,
    ticketsSold: 0,
    confirmedRevenueInr: 0,
    pendingRefundCount: 0,
    pendingRefundAmountInr: 0,
    processedRefundAmountInr: 0,
  };

  for (const booking of bookings) {
    if (booking.status === BOOKING_STATUS.CONFIRMED) {
      summary.confirmedCount += 1;
      summary.ticketsSold += booking.tickets;
      summary.confirmedRevenueInr = roundCurrency(summary.confirmedRevenueInr + booking.totalPrice);
      continue;
    }

    if (booking.status === BOOKING_STATUS.CANCELLED) {
      summary.cancelledCount += 1;

      if (booking.refundStatus === REFUND_STATUS.PENDING) {
        summary.pendingRefundCount += 1;
        summary.pendingRefundAmountInr = roundCurrency(
          summary.pendingRefundAmountInr + booking.totalPrice
        );
      } else if (booking.refundStatus === REFUND_STATUS.PROCESSED) {
        summary.processedRefundAmountInr = roundCurrency(
          summary.processedRefundAmountInr + booking.totalPrice
        );
      }
    }
  }

  return summary;
};

export const toBookingDto = (
  booking,
  { includeEventDetails = false, includeUserDetails = false } = {}
) => {
  if (!booking) return null;

  const isPopulatedEvent =
    Boolean(booking.event) &&
    typeof booking.event === 'object' &&
    'eventCode' in booking.event;

  const isPopulatedUser =
    Boolean(booking.user) &&
    typeof booking.user === 'object' &&
    ('email' in booking.user || 'name' in booking.user);

  const rawEventId = isPopulatedEvent
    ? booking.event._id ?? booking.event.id
    : booking.populated?.('event') ?? booking.event;

  const rawUserId = isPopulatedUser
    ? booking.user._id ?? booking.user.id
    : booking.populated?.('user') ?? booking.user;

  const snapshot = buildEventSnapshot(booking.eventSnapshot);

  return {
    id: String(booking._id ?? booking.id),
    user: rawUserId ? String(rawUserId) : null,
    ...(includeUserDetails
      ? {
          userDetails: isPopulatedUser ? buildSafeUserSummary(booking.user) : null,
        }
      : {}),
    event: rawEventId ? String(rawEventId) : null,
    eventSnapshot: snapshot,
    ...(includeEventDetails
      ? {
          eventDetails: isPopulatedEvent ? toEventDto(booking.event) : snapshot,
        }
      : {}),
    tickets: booking.tickets,
    totalPrice: booking.totalPrice,
    currency: booking.currency ?? BOOKING_CURRENCY,
    bookedAt: booking.bookedAt,
    status: booking.status,
    cancelledBy: booking.cancelledBy ?? null,
    cancellationReason: booking.cancellationReason ?? null,
    cancelledAt: booking.cancelledAt ?? null,
    refundStatus: booking.refundStatus ?? REFUND_STATUS.NOT_APPLICABLE,
    refundedAt: booking.refundedAt ?? null,
    ...(booking.createdAt !== undefined ? { createdAt: booking.createdAt } : {}),
    ...(booking.updatedAt !== undefined ? { updatedAt: booking.updatedAt } : {}),
  };
};

export const createBookingService = ({
  bookingRepository = defaultBookingRepository,
  eventRepository = defaultEventRepository,
  logger = console,
} = {}) => {
  const requireEventById = async (eventId) => {
    const event = await eventRepository.findEventById(eventId);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    return event;
  };

  const compensateSeatReservation = async (eventId, tickets) => {
    try {
      await eventRepository.incrementEventSeats(eventId, tickets);
    } catch (rollbackErr) {
      logger.error('Failed to compensate reserved seats:', rollbackErr.message);
    }
  };

  const diagnoseReservationFailure = async (eventId, now) => {
    const event = await eventRepository.findEventById(eventId);
    if (!event) {
      return new NotFoundError('Event not found');
    }

    if (event.status === EVENT_STATUS.CANCELLED) {
      return new ConflictError('Cannot book tickets for a cancelled event');
    }

    if (new Date(event.dateTime).getTime() <= now.getTime()) {
      return new BadRequestError('Cannot book tickets for a past or already started event');
    }

    return new ConflictError(
      event.seatsAvailable === 0
        ? 'Event is sold out'
        : `Only ${event.seatsAvailable} seat(s) available`
    );
  };

  /**
   * Atomically reserves event seats before persisting a booking snapshot in INR.
   * Restores reserved seats via compensation if booking persistence fails.
   */
  const bookTickets = async ({ userId, eventId, tickets }) => {
    if (typeof tickets !== 'number' || !Number.isInteger(tickets) || tickets < 1) {
      throw new BadRequestError('Ticket count must be a positive whole number');
    }

    const now = new Date();
    const reservedEvent = await eventRepository.reserveEventSeats(eventId, tickets, { now });

    if (!reservedEvent) {
      throw await diagnoseReservationFailure(eventId, now);
    }

    const totalPrice = roundCurrency(reservedEvent.ticketPrice * tickets);
    const bookedAt = new Date();

    try {
      const created = await bookingRepository.createBooking({
        user: userId,
        event: reservedEvent._id ?? eventId,
        eventSnapshot: buildEventSnapshot(reservedEvent),
        tickets,
        totalPrice,
        currency: BOOKING_CURRENCY,
        bookedAt,
        status: BOOKING_STATUS.CONFIRMED,
        refundStatus: REFUND_STATUS.NOT_APPLICABLE,
        refundedAt: null,
      });

      return toBookingDto(created);
    } catch (err) {
      await compensateSeatReservation(eventId, tickets);
      throw err;
    }
  };

  /**
   * Lists the authenticated user's bookings newest-first with live event details
   * or snapshot fallback when the referenced event has been deleted.
   */
  const getMyBookings = async (userId, { page, limit } = {}) => {
    const pagination = resolvePagination({ page, limit });
    const result = await bookingRepository.findBookingsByUser(
      userId,
      ...(pagination ? [{ pagination }] : [])
    );
    return formatPaginatedResponse(result, 'bookings', (booking) =>
      toBookingDto(booking, { includeEventDetails: true })
    );
  };

  /**
   * Cancels an active booking owned by the caller before the event starts and
   * atomically prevents double seat restoration under concurrent cancel requests.
   */
  const cancelBooking = async ({ userId, bookingId }) => {
    const booking = await bookingRepository.findBookingById(bookingId);
    if (!booking) {
      throw new NotFoundError('Booking not found');
    }

    if (String(booking.user?._id ?? booking.user) !== String(userId)) {
      throw new ForbiddenError('You can only cancel your own bookings');
    }

    if (booking.status !== BOOKING_STATUS.CONFIRMED) {
      throw new ConflictError('Booking is already cancelled');
    }

    const eventId = String(booking.event?._id ?? booking.event);
    const liveEvent = await eventRepository.findEventById(eventId);
    const eventStartTime = liveEvent?.dateTime ?? booking.eventSnapshot.dateTime;

    if (new Date(eventStartTime).getTime() <= Date.now()) {
      throw new BadRequestError('Cannot cancel a booking after the event has started');
    }

    const refundStatus =
      Number(booking.totalPrice) > 0 ? REFUND_STATUS.PENDING : REFUND_STATUS.NOT_APPLICABLE;

    const cancelled = await bookingRepository.cancelConfirmedBooking(bookingId, userId, {
      cancelledAt: new Date(),
      cancelledBy: CANCELLATION_ACTORS.USER,
      cancellationReason: 'Cancelled by user',
      refundStatus,
    });

    if (!cancelled) {
      throw new ConflictError('Booking is already cancelled');
    }

    if (liveEvent) {
      await eventRepository.incrementEventSeats(eventId, cancelled.tickets);
    }

    return toBookingDto(cancelled);
  };

  /**
   * Returns all bookings for a single event with safe user details and
   * aggregated INR revenue/refund accounting metrics for admin inspection.
   */
  const getEventBookings = async (eventId) => {
    const event = await requireEventById(eventId);
    const bookings = await bookingRepository.findBookingsByEvent(eventId);

    return {
      event: toEventDto(event),
      bookings: bookings.map((booking) => toBookingDto(booking, { includeUserDetails: true })),
      summary: summarizeEventBookings(bookings),
    };
  };

  /**
   * Atomically transitions all pending cancelled bookings on an event to processed
   * with a shared refund completion timestamp.
   */
  const processEventRefunds = async (eventId) => {
    const event = await requireEventById(eventId);
    const refundedAt = new Date();
    const result = await bookingRepository.markPendingRefundsProcessedForEvent(eventId, {
      refundedAt,
    });
    const processedCount = result?.modifiedCount ?? 0;

    return {
      eventId: String(event._id ?? eventId),
      processedCount,
      refundedAt: processedCount > 0 ? refundedAt : null,
    };
  };

  return {
    bookTickets,
    getMyBookings,
    cancelBooking,
    getEventBookings,
    processEventRefunds,
  };
};

export const bookingService = createBookingService();
