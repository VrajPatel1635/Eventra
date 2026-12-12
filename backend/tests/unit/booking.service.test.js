import { describe, expect, it, vi } from 'vitest';
import { BOOKING_STATUS, CANCELLATION_ACTORS } from '../../src/constants/bookingStatus.js';
import { EVENT_CATEGORIES } from '../../src/constants/eventCategories.js';
import { EVENT_STATUS } from '../../src/constants/eventStatus.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../src/errors/AppError.js';
import { createBookingService, toBookingDto } from '../../src/services/booking.service.js';

const FUTURE_DATE = new Date('2028-06-15T19:30:00.000Z');
const EVENT_ID = '507f1f77bcf86cd799439021';
const USER_ID = '507f1f77bcf86cd799439011';

const sampleReservedEvent = (overrides = {}) => ({
  _id: EVENT_ID,
  eventCode: 'EVT-101',
  name: 'Midnight Synth Live',
  venue: 'Indiranagar Loft, Bengaluru',
  category: EVENT_CATEGORIES.CONCERT,
  dateTime: FUTURE_DATE,
  ticketPrice: 499.5,
  seatsAvailable: 8,
  status: EVENT_STATUS.SCHEDULED,
  cancelledAt: null,
  ...overrides,
});

const createMockRepositories = () => ({
  eventRepository: {
    reserveEventSeats: vi.fn().mockResolvedValue(sampleReservedEvent()),
    findEventById: vi.fn().mockResolvedValue(null),
    incrementEventSeats: vi.fn().mockResolvedValue(sampleReservedEvent({ seatsAvailable: 10 })),
  },
  bookingRepository: {
    createBooking: vi.fn(async (data) => ({
      _id: '507f1f77bcf86cd799439031',
      cancelledBy: null,
      cancellationReason: null,
      cancelledAt: null,
      ...data,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    })),
    findBookingsByUser: vi.fn().mockResolvedValue([]),
    findBookingById: vi.fn().mockResolvedValue(null),
    cancelConfirmedBooking: vi.fn(async (id, _userId, update) => ({
      _id: id,
      user: USER_ID,
      event: EVENT_ID,
      eventSnapshot: {
        eventCode: 'EVT-101',
        name: 'Midnight Synth Live',
        venue: 'Indiranagar Loft, Bengaluru',
        category: 'concert',
        dateTime: FUTURE_DATE,
        ticketPrice: 499.5,
      },
      tickets: 2,
      totalPrice: 999,
      currency: 'INR',
      bookedAt: new Date('2026-01-01T00:00:00.000Z'),
      status: BOOKING_STATUS.CANCELLED,
      ...update,
    })),
  },
});

describe('toBookingDto serializer', () => {
  it('maps _id to id, normalizes references, preserves INR currency, and strips __v', () => {
    const dto = toBookingDto({
      _id: 'book-1',
      user: USER_ID,
      event: EVENT_ID,
      eventSnapshot: {
        eventCode: 'EVT-101',
        name: 'Midnight Synth Live',
        venue: 'Indiranagar Loft',
        category: 'concert',
        dateTime: FUTURE_DATE,
        ticketPrice: 1499,
      },
      tickets: 2,
      totalPrice: 2998,
      currency: 'INR',
      bookedAt: new Date('2026-01-01T00:00:00.000Z'),
      status: BOOKING_STATUS.CONFIRMED,
      __v: 0,
    });

    expect(dto).toEqual({
      id: 'book-1',
      user: USER_ID,
      event: EVENT_ID,
      eventSnapshot: {
        eventCode: 'EVT-101',
        name: 'Midnight Synth Live',
        venue: 'Indiranagar Loft',
        category: 'concert',
        dateTime: FUTURE_DATE,
        ticketPrice: 1499,
      },
      tickets: 2,
      totalPrice: 2998,
      currency: 'INR',
      bookedAt: new Date('2026-01-01T00:00:00.000Z'),
      status: BOOKING_STATUS.CONFIRMED,
      cancelledBy: null,
      cancellationReason: null,
      cancelledAt: null,
    });
    expect(dto).not.toHaveProperty('__v');
    expect(dto).not.toHaveProperty('_id');
  });
});

describe('BookingService.bookTickets', () => {
  it('atomically reserves seats, snapshots event details, rounds INR totalPrice to 2 decimals, and creates confirmed booking', async () => {
    const { eventRepository, bookingRepository } = createMockRepositories();
    eventRepository.reserveEventSeats.mockResolvedValue(
      sampleReservedEvent({ ticketPrice: 19.99, seatsAvailable: 7 })
    );
    const bookingService = createBookingService({ eventRepository, bookingRepository });

    const booking = await bookingService.bookTickets({
      userId: USER_ID,
      eventId: EVENT_ID,
      tickets: 3,
    });

    expect(eventRepository.reserveEventSeats).toHaveBeenCalledWith(EVENT_ID, 3, {
      now: expect.any(Date),
    });

    const createdArg = bookingRepository.createBooking.mock.calls[0][0];
    expect(createdArg.totalPrice).toBe(59.97);
    expect(createdArg.currency).toBe('INR');
    expect(createdArg.status).toBe(BOOKING_STATUS.CONFIRMED);
    expect(createdArg.eventSnapshot).toEqual({
      eventCode: 'EVT-101',
      name: 'Midnight Synth Live',
      venue: 'Indiranagar Loft, Bengaluru',
      category: 'concert',
      dateTime: FUTURE_DATE,
      ticketPrice: 19.99,
    });

    expect(booking.id).toBe('507f1f77bcf86cd799439031');
    expect(booking.totalPrice).toBe(59.97);
    expect(booking.currency).toBe('INR');
  });

  it('rejects invalid non-whole or non-positive ticket counts with BadRequestError without reserving seats', async () => {
    const { eventRepository, bookingRepository } = createMockRepositories();
    const bookingService = createBookingService({ eventRepository, bookingRepository });

    for (const badTickets of [0, -1, 1.5, '2', undefined, null]) {
      await expect(
        bookingService.bookTickets({ userId: USER_ID, eventId: EVENT_ID, tickets: badTickets })
      ).rejects.toBeInstanceOf(BadRequestError);
    }

    expect(eventRepository.reserveEventSeats).not.toHaveBeenCalled();
    expect(bookingRepository.createBooking).not.toHaveBeenCalled();
  });

  it('throws NotFoundError when event does not exist', async () => {
    const { eventRepository, bookingRepository } = createMockRepositories();
    eventRepository.reserveEventSeats.mockResolvedValue(null);
    eventRepository.findEventById.mockResolvedValue(null);
    const bookingService = createBookingService({ eventRepository, bookingRepository });

    await expect(
      bookingService.bookTickets({ userId: USER_ID, eventId: EVENT_ID, tickets: 2 })
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('throws BadRequestError when event has already started or passed', async () => {
    const { eventRepository, bookingRepository } = createMockRepositories();
    eventRepository.reserveEventSeats.mockResolvedValue(null);
    eventRepository.findEventById.mockResolvedValue(
      sampleReservedEvent({ dateTime: new Date(Date.now() - 60_000), seatsAvailable: 20 })
    );
    const bookingService = createBookingService({ eventRepository, bookingRepository });

    await expect(
      bookingService.bookTickets({ userId: USER_ID, eventId: EVENT_ID, tickets: 2 })
    ).rejects.toBeInstanceOf(BadRequestError);
  });

  it('throws ConflictError when remaining seats are insufficient', async () => {
    const { eventRepository, bookingRepository } = createMockRepositories();
    eventRepository.reserveEventSeats.mockResolvedValue(null);
    eventRepository.findEventById.mockResolvedValue(
      sampleReservedEvent({ dateTime: FUTURE_DATE, seatsAvailable: 1 })
    );
    const bookingService = createBookingService({ eventRepository, bookingRepository });

    await expect(
      bookingService.bookTickets({ userId: USER_ID, eventId: EVENT_ID, tickets: 2 })
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('restores reserved seats via rollback compensation if booking persistence fails', async () => {
    const { eventRepository, bookingRepository } = createMockRepositories();
    const dbFailure = new Error('Simulated booking write failure');
    bookingRepository.createBooking.mockRejectedValue(dbFailure);
    const bookingService = createBookingService({ eventRepository, bookingRepository });

    await expect(
      bookingService.bookTickets({ userId: USER_ID, eventId: EVENT_ID, tickets: 4 })
    ).rejects.toThrow('Simulated booking write failure');

    expect(eventRepository.incrementEventSeats).toHaveBeenCalledWith(EVENT_ID, 4);
  });

  it('preserves the original booking persistence error even if rollback compensation fails', async () => {
    const { eventRepository, bookingRepository } = createMockRepositories();
    const logger = { error: vi.fn() };
    bookingRepository.createBooking.mockRejectedValue(new Error('Primary booking write failed'));
    eventRepository.incrementEventSeats.mockRejectedValue(new Error('Rollback write failed'));
    const bookingService = createBookingService({ eventRepository, bookingRepository, logger });

    await expect(
      bookingService.bookTickets({ userId: USER_ID, eventId: EVENT_ID, tickets: 2 })
    ).rejects.toThrow('Primary booking write failed');

    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('throws ConflictError when attempting to book a cancelled event', async () => {
    const { eventRepository, bookingRepository } = createMockRepositories();
    eventRepository.reserveEventSeats.mockResolvedValue(null);
    eventRepository.findEventById.mockResolvedValue(
      sampleReservedEvent({ status: EVENT_STATUS.CANCELLED, seatsAvailable: 20 })
    );
    const bookingService = createBookingService({ eventRepository, bookingRepository });

    await expect(
      bookingService.bookTickets({ userId: USER_ID, eventId: EVENT_ID, tickets: 2 })
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('BookingService.getMyBookings', () => {
  it('returns user bookings with populated live eventDetails and snapshot fallback for deleted events', async () => {
    const { eventRepository, bookingRepository } = createMockRepositories();
    bookingRepository.findBookingsByUser.mockResolvedValue([
      {
        _id: 'book-live',
        user: USER_ID,
        event: sampleReservedEvent(),
        eventSnapshot: {
          eventCode: 'EVT-101',
          name: 'Midnight Synth Live',
          venue: 'Indiranagar Loft, Bengaluru',
          category: 'concert',
          dateTime: FUTURE_DATE,
          ticketPrice: 400,
        },
        tickets: 2,
        totalPrice: 800,
        currency: 'INR',
        bookedAt: new Date('2026-02-01T00:00:00.000Z'),
        status: BOOKING_STATUS.CONFIRMED,
        cancelledBy: null,
        cancellationReason: null,
        cancelledAt: null,
      },
      {
        _id: 'book-deleted-evt',
        user: USER_ID,
        event: null,
        populated: () => 'deleted-event-id',
        eventSnapshot: {
          eventCode: 'EVT-DEL',
          name: 'Deleted Show',
          venue: 'Old Venue',
          category: 'theatre',
          dateTime: FUTURE_DATE,
          ticketPrice: 600,
        },
        tickets: 1,
        totalPrice: 600,
        currency: 'INR',
        bookedAt: new Date('2026-01-15T00:00:00.000Z'),
        status: BOOKING_STATUS.CANCELLED,
        cancelledBy: CANCELLATION_ACTORS.ADMIN,
        cancellationReason: 'Event cancelled by admin',
        cancelledAt: new Date('2026-01-16T00:00:00.000Z'),
      },
    ]);

    const bookingService = createBookingService({ eventRepository, bookingRepository });
    const bookings = await bookingService.getMyBookings(USER_ID);

    expect(bookingRepository.findBookingsByUser).toHaveBeenCalledWith(USER_ID);
    expect(bookings).toHaveLength(2);

    expect(bookings[0].event).toBe(EVENT_ID);
    expect(bookings[0].eventDetails).toMatchObject({
      id: EVENT_ID,
      eventCode: 'EVT-101',
      ticketPrice: 499.5,
      status: EVENT_STATUS.SCHEDULED,
    });
    expect(bookings[0].totalPrice).toBe(800);

    expect(bookings[1].event).toBe('deleted-event-id');
    expect(bookings[1].eventDetails).toEqual({
      eventCode: 'EVT-DEL',
      name: 'Deleted Show',
      venue: 'Old Venue',
      category: 'theatre',
      dateTime: FUTURE_DATE,
      ticketPrice: 600,
    });
    expect(bookings[1].cancelledBy).toBe(CANCELLATION_ACTORS.ADMIN);
    expect(bookings[1].cancellationReason).toBe('Event cancelled by admin');
  });
});

describe('BookingService.cancelBooking', () => {
  it('atomically cancels an active owner booking before event start and restores seats', async () => {
    const { eventRepository, bookingRepository } = createMockRepositories();
    bookingRepository.findBookingById.mockResolvedValue({
      _id: 'book-1',
      user: USER_ID,
      event: EVENT_ID,
      eventSnapshot: { dateTime: FUTURE_DATE },
      tickets: 2,
      status: BOOKING_STATUS.CONFIRMED,
    });
    eventRepository.findEventById.mockResolvedValue(sampleReservedEvent({ dateTime: FUTURE_DATE }));

    const bookingService = createBookingService({ eventRepository, bookingRepository });
    const cancelled = await bookingService.cancelBooking({ userId: USER_ID, bookingId: 'book-1' });

    expect(bookingRepository.cancelConfirmedBooking).toHaveBeenCalledWith('book-1', USER_ID, {
      cancelledAt: expect.any(Date),
      cancelledBy: CANCELLATION_ACTORS.USER,
      cancellationReason: 'Cancelled by user',
    });
    expect(eventRepository.incrementEventSeats).toHaveBeenCalledWith(EVENT_ID, 2);
    expect(cancelled.status).toBe(BOOKING_STATUS.CANCELLED);
    expect(cancelled.cancelledBy).toBe(CANCELLATION_ACTORS.USER);
  });

  it('rejects missing booking (404), non-owner (403), past event (400), and already-cancelled or concurrent double-cancel (409)', async () => {
    const { eventRepository, bookingRepository } = createMockRepositories();
    const bookingService = createBookingService({ eventRepository, bookingRepository });

    await expect(
      bookingService.cancelBooking({ userId: USER_ID, bookingId: 'missing-id' })
    ).rejects.toBeInstanceOf(NotFoundError);

    bookingRepository.findBookingById.mockResolvedValueOnce({
      _id: 'book-1',
      user: 'other-user-id',
      event: EVENT_ID,
      eventSnapshot: { dateTime: FUTURE_DATE },
      tickets: 2,
      status: BOOKING_STATUS.CONFIRMED,
    });
    await expect(
      bookingService.cancelBooking({ userId: USER_ID, bookingId: 'book-1' })
    ).rejects.toBeInstanceOf(ForbiddenError);

    bookingRepository.findBookingById.mockResolvedValueOnce({
      _id: 'book-1',
      user: USER_ID,
      event: EVENT_ID,
      eventSnapshot: { dateTime: FUTURE_DATE },
      tickets: 2,
      status: BOOKING_STATUS.CANCELLED,
    });
    await expect(
      bookingService.cancelBooking({ userId: USER_ID, bookingId: 'book-1' })
    ).rejects.toBeInstanceOf(ConflictError);

    const pastDate = new Date(Date.now() - 60_000);
    bookingRepository.findBookingById.mockResolvedValueOnce({
      _id: 'book-1',
      user: USER_ID,
      event: EVENT_ID,
      eventSnapshot: { dateTime: pastDate },
      tickets: 2,
      status: BOOKING_STATUS.CONFIRMED,
    });
    eventRepository.findEventById.mockResolvedValueOnce(sampleReservedEvent({ dateTime: pastDate }));
    await expect(
      bookingService.cancelBooking({ userId: USER_ID, bookingId: 'book-1' })
    ).rejects.toBeInstanceOf(BadRequestError);

    bookingRepository.findBookingById.mockResolvedValueOnce({
      _id: 'book-1',
      user: USER_ID,
      event: EVENT_ID,
      eventSnapshot: { dateTime: FUTURE_DATE },
      tickets: 2,
      status: BOOKING_STATUS.CONFIRMED,
    });
    eventRepository.findEventById.mockResolvedValueOnce(sampleReservedEvent({ dateTime: FUTURE_DATE }));
    bookingRepository.cancelConfirmedBooking.mockResolvedValueOnce(null);
    await expect(
      bookingService.cancelBooking({ userId: USER_ID, bookingId: 'book-1' })
    ).rejects.toBeInstanceOf(ConflictError);

    expect(eventRepository.incrementEventSeats).not.toHaveBeenCalled();
  });
});

