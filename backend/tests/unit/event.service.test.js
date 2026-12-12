import { describe, expect, it, vi } from 'vitest';
import { EVENT_CATEGORIES } from '../../src/constants/eventCategories.js';
import { EVENT_STATUS } from '../../src/constants/eventStatus.js';
import { ROLES } from '../../src/constants/roles.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../src/errors/AppError.js';
import { buildEventSearchFilter } from '../../src/repositories/event.repository.js';
import { createEventService, toEventDto } from '../../src/services/event.service.js';

const createMockEventRepository = () => ({
  findEventByCode: vi.fn().mockResolvedValue(null),
  findEvents: vi.fn().mockResolvedValue([]),
  searchEvents: vi.fn().mockResolvedValue([]),
  findEventById: vi.fn().mockResolvedValue(null),
  createEvent: vi.fn(async (data) => ({
    _id: '507f1f77bcf86cd799439021',
    ...data,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  })),
  updateEventById: vi.fn(async (id, data) => ({
    _id: id,
    eventCode: 'EVT-01',
    name: 'Updated Name',
    venue: 'Main Hall',
    category: EVENT_CATEGORIES.CONCERT,
    dateTime: new Date('2027-07-20T18:00:00.000Z'),
    ticketPrice: 750,
    seatsAvailable: 80,
    ...data,
  })),
  incrementEventSeats: vi.fn(async (id, seats) => ({
    _id: id,
    eventCode: 'EVT-01',
    name: 'Jazz Night',
    venue: 'Main Hall',
    category: EVENT_CATEGORIES.CONCERT,
    dateTime: new Date('2027-07-20T18:00:00.000Z'),
    ticketPrice: 750,
    seatsAvailable: 80 + seats,
  })),
  deleteEventById: vi.fn(async (id) => ({
    _id: id,
    eventCode: 'EVT-01',
    name: 'Jazz Night',
    venue: 'Main Hall',
    category: EVENT_CATEGORIES.CONCERT,
    dateTime: new Date('2027-07-20T18:00:00.000Z'),
    ticketPrice: 750,
    seatsAvailable: 80,
    status: EVENT_STATUS.SCHEDULED,
    cancelledAt: null,
  })),
  cancelScheduledEvent: vi.fn(async (id, { cancelledAt } = {}) => ({
    _id: id,
    eventCode: 'EVT-01',
    name: 'Jazz Night',
    venue: 'Main Hall',
    category: EVENT_CATEGORIES.CONCERT,
    dateTime: new Date('2027-07-20T18:00:00.000Z'),
    ticketPrice: 750,
    seatsAvailable: 80,
    status: EVENT_STATUS.CANCELLED,
    cancelledAt: cancelledAt ?? new Date('2026-01-02T00:00:00.000Z'),
  })),
  hasConfirmedBookings: vi.fn().mockResolvedValue(false),
  cancelConfirmedBookingsForEvent: vi.fn().mockResolvedValue({ modifiedCount: 2 }),
});

const validEventInput = {
  eventCode: 'evt-01',
  name: '  Indie Jazz Showcase  ',
  venue: '  Blue Note Hall  ',
  category: 'Concert',
  dateTime: new Date('2027-07-20T18:00:00.000Z'),
  ticketPrice: 750,
  seatsAvailable: 80,
};

describe('toEventDto serializer', () => {
  it('maps _id to id and exposes only event DTO fields', () => {
    const dto = toEventDto({
      _id: 'evt-mongo-id',
      eventCode: 'EVT-01',
      name: 'Jazz Night',
      venue: 'Main Stage',
      category: EVENT_CATEGORIES.CONCERT,
      dateTime: new Date('2027-07-20T18:00:00.000Z'),
      ticketPrice: 500,
      seatsAvailable: 50,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      __v: 0,
    });

    expect(dto).toEqual({
      id: 'evt-mongo-id',
      eventCode: 'EVT-01',
      name: 'Jazz Night',
      venue: 'Main Stage',
      category: 'concert',
      dateTime: new Date('2027-07-20T18:00:00.000Z'),
      ticketPrice: 500,
      seatsAvailable: 50,
      status: EVENT_STATUS.SCHEDULED,
      cancelledAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    expect(dto).not.toHaveProperty('__v');
    expect(dto).not.toHaveProperty('_id');
  });
});

describe('EventService.createEvent', () => {
  it('normalizes eventCode, trims text fields, creates the event, and returns a clean DTO', async () => {
    const eventRepository = createMockEventRepository();
    const eventService = createEventService({ eventRepository });

    const created = await eventService.createEvent(validEventInput);

    expect(eventRepository.findEventByCode).toHaveBeenCalledWith('EVT-01');
    expect(eventRepository.createEvent).toHaveBeenCalledWith({
      eventCode: 'EVT-01',
      name: 'Indie Jazz Showcase',
      venue: 'Blue Note Hall',
      category: 'concert',
      dateTime: new Date('2027-07-20T18:00:00.000Z'),
      ticketPrice: 750,
      seatsAvailable: 80,
    });
    expect(created.id).toBe('507f1f77bcf86cd799439021');
    expect(created.eventCode).toBe('EVT-01');
  });

  it('rejects duplicate eventCode case-insensitively with ConflictError before persisting', async () => {
    const eventRepository = createMockEventRepository();
    eventRepository.findEventByCode.mockResolvedValue({
      _id: 'existing-evt-id',
      eventCode: 'EVT-01',
    });
    const eventService = createEventService({ eventRepository });

    await expect(
      eventService.createEvent({ ...validEventInput, eventCode: '  evt-01  ' })
    ).rejects.toBeInstanceOf(ConflictError);

    expect(eventRepository.findEventByCode).toHaveBeenCalledWith('EVT-01');
    expect(eventRepository.createEvent).not.toHaveBeenCalled();
  });

  it('maps concurrent Mongo duplicate key (11000) errors during createEvent to ConflictError', async () => {
    const eventRepository = createMockEventRepository();
    const dupErr = new Error('E11000 duplicate key');
    dupErr.code = 11000;
    eventRepository.createEvent.mockRejectedValueOnce(dupErr);

    const eventService = createEventService({ eventRepository });

    await expect(eventService.createEvent(validEventInput)).rejects.toBeInstanceOf(ConflictError);

    const nestedDupErr = new Error('Wrapper error', { cause: Object.assign(new Error('dup'), { code: 11000 }) });
    eventRepository.createEvent.mockRejectedValueOnce(nestedDupErr);

    await expect(eventService.createEvent(validEventInput)).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('EventService.listEvents', () => {
  it('lists upcoming events for regular users and ignores includePast=true', async () => {
    const eventRepository = createMockEventRepository();
    eventRepository.findEvents.mockResolvedValue([
      {
        _id: 'evt-1',
        eventCode: 'EVT-01',
        name: 'Future Concert',
        venue: 'Arena',
        category: EVENT_CATEGORIES.CONCERT,
        dateTime: new Date('2027-08-01T18:00:00.000Z'),
        ticketPrice: 999,
        seatsAvailable: 40,
      },
    ]);
    const eventService = createEventService({ eventRepository });

    const result = await eventService.listEvents({
      includePast: true,
      role: ROLES.USER,
    });

    expect(eventRepository.findEvents).toHaveBeenCalledWith({ includePast: false });
    expect(result.events).toHaveLength(1);
    expect(result.events[0].id).toBe('evt-1');
    expect(result).not.toHaveProperty('pagination');
  });

  it('passes includePast=true to repository only when caller is admin and forwards optional pagination', async () => {
    const eventRepository = createMockEventRepository();
    eventRepository.findEvents.mockResolvedValueOnce([]).mockResolvedValueOnce({
      items: [
        {
          _id: 'evt-page-2',
          eventCode: 'EVT-02',
          name: 'Page 2 Concert',
          venue: 'Arena',
          category: EVENT_CATEGORIES.CONCERT,
          dateTime: new Date('2027-08-01T18:00:00.000Z'),
          ticketPrice: 999,
          seatsAvailable: 40,
        },
      ],
      pagination: { page: 2, limit: 5, total: 6, totalPages: 2 },
    });
    const eventService = createEventService({ eventRepository });

    await eventService.listEvents({
      includePast: true,
      role: ROLES.ADMIN,
    });

    expect(eventRepository.findEvents).toHaveBeenCalledWith({ includePast: true });

    const paged = await eventService.listEvents({
      includePast: true,
      role: ROLES.ADMIN,
      page: 2,
      limit: 5,
    });

    expect(eventRepository.findEvents).toHaveBeenLastCalledWith({
      includePast: true,
      pagination: { page: 2, limit: 5, skip: 5 },
    });
    expect(paged).toEqual({
      events: [expect.objectContaining({ id: 'evt-page-2' })],
      pagination: { page: 2, limit: 5, total: 6, totalPages: 2 },
    });
  });
});

describe('EventService.getEventById', () => {
  it('returns the event DTO when found', async () => {
    const eventRepository = createMockEventRepository();
    eventRepository.findEventById.mockResolvedValue({
      _id: '507f1f77bcf86cd799439021',
      eventCode: 'EVT-01',
      name: 'Future Concert',
      venue: 'Arena',
      category: EVENT_CATEGORIES.CONCERT,
      dateTime: new Date('2027-08-01T18:00:00.000Z'),
      ticketPrice: 999,
      seatsAvailable: 40,
    });
    const eventService = createEventService({ eventRepository });

    const event = await eventService.getEventById('507f1f77bcf86cd799439021');

    expect(eventRepository.findEventById).toHaveBeenCalledWith('507f1f77bcf86cd799439021');
    expect(event.id).toBe('507f1f77bcf86cd799439021');
    expect(event.eventCode).toBe('EVT-01');
  });

  it('throws NotFoundError when event does not exist', async () => {
    const eventRepository = createMockEventRepository();
    const eventService = createEventService({ eventRepository });

    await expect(eventService.getEventById('507f1f77bcf86cd799439099')).rejects.toBeInstanceOf(
      NotFoundError
    );
  });
});

describe('buildEventSearchFilter & EventService.searchEvents', () => {
  it('defaults to upcoming events when no date range is provided and escapes regex chars', () => {
    const now = new Date('2027-01-01T00:00:00.000Z');
    const filter = buildEventSearchFilter(
      {
        name: 'Jazz (Live) [2027]*',
        venue: 'Hall [A]',
        category: 'Concert',
        minPrice: 100,
        maxPrice: 1000,
      },
      { now }
    );

    expect(filter).toEqual({
      name: { $regex: 'Jazz \\(Live\\) \\[2027\\]\\*', $options: 'i' },
      venue: { $regex: 'Hall \\[A\\]', $options: 'i' },
      category: 'concert',
      dateTime: { $gt: now },
      ticketPrice: { $gte: 100, $lte: 1000 },
      status: { $ne: EVENT_STATUS.CANCELLED },
    });
  });

  it('applies explicit startDate and endDate bounds when provided and ignores blank text filters', () => {
    const startDate = new Date('2027-05-01T00:00:00.000Z');
    const endDate = new Date('2027-05-31T23:59:59.999Z');

    const filter = buildEventSearchFilter({
      name: '   ',
      venue: '',
      startDate,
      endDate,
    });

    expect(filter).toEqual({
      dateTime: { $gte: startDate, $lte: endDate },
      status: { $ne: EVENT_STATUS.CANCELLED },
    });
  });

  it('delegates search to repository and maps results to DTOs', async () => {
    const eventRepository = createMockEventRepository();
    eventRepository.searchEvents.mockResolvedValue([
      {
        _id: 'evt-search-1',
        eventCode: 'EVT-99',
        name: 'Synth Night',
        venue: 'Loft',
        category: EVENT_CATEGORIES.CONCERT,
        dateTime: new Date('2027-06-15T19:00:00.000Z'),
        ticketPrice: 500,
        seatsAvailable: 20,
      },
    ]);
    const eventService = createEventService({ eventRepository });

    const result = await eventService.searchEvents({ category: 'concert', maxPrice: 600 });

    expect(eventRepository.searchEvents).toHaveBeenCalledWith({
      category: 'concert',
      maxPrice: 600,
    });
    expect(result.events).toHaveLength(1);
    expect(result.events[0].id).toBe('evt-search-1');
    expect(result).not.toHaveProperty('pagination');
  });

  it('forwards pagination without polluting Mongo search filters when page or limit is provided', async () => {
    const eventRepository = createMockEventRepository();
    eventRepository.searchEvents.mockResolvedValue({
      items: [
        {
          _id: 'evt-search-p1',
          eventCode: 'EVT-99',
          name: 'Synth Night',
          venue: 'Loft',
          category: EVENT_CATEGORIES.CONCERT,
          dateTime: new Date('2027-06-15T19:00:00.000Z'),
          ticketPrice: 500,
          seatsAvailable: 20,
        },
      ],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    const eventService = createEventService({ eventRepository });

    const result = await eventService.searchEvents({
      category: 'concert',
      page: 1,
      limit: 10,
    });

    expect(eventRepository.searchEvents).toHaveBeenCalledWith(
      { category: 'concert' },
      { pagination: { page: 1, limit: 10, skip: 0 } }
    );
    expect(result.events).toHaveLength(1);
    expect(result.pagination).toEqual({ page: 1, limit: 10, total: 1, totalPages: 1 });
  });

  it('rejects inverted date or price ranges with BadRequestError', async () => {
    const eventRepository = createMockEventRepository();
    const eventService = createEventService({ eventRepository });

    await expect(
      eventService.searchEvents({
        startDate: new Date('2027-06-10T00:00:00.000Z'),
        endDate: new Date('2027-06-01T00:00:00.000Z'),
      })
    ).rejects.toBeInstanceOf(BadRequestError);

    await expect(
      eventService.searchEvents({ minPrice: 1000, maxPrice: 500 })
    ).rejects.toBeInstanceOf(BadRequestError);

    expect(eventRepository.searchEvents).not.toHaveBeenCalled();
  });
});

describe('EventService.updateEvent', () => {
  it('allows partial update and keeping the event own eventCode', async () => {
    const eventId = '507f1f77bcf86cd799439021';
    const eventRepository = createMockEventRepository();
    eventRepository.findEventById.mockResolvedValue({
      _id: eventId,
      eventCode: 'EVT-01',
    });
    eventRepository.findEventByCode.mockResolvedValue({
      _id: eventId,
      eventCode: 'EVT-01',
    });

    const eventService = createEventService({ eventRepository });
    const updated = await eventService.updateEvent(eventId, {
      eventCode: '  evt-01 ',
      name: '  Updated Concert  ',
      ticketPrice: 1200,
    });

    expect(eventRepository.updateEventById).toHaveBeenCalledWith(eventId, {
      eventCode: 'EVT-01',
      name: 'Updated Concert',
      ticketPrice: 1200,
    });
    expect(updated.name).toBe('Updated Concert');
  });

  it('rejects stealing another event code with ConflictError', async () => {
    const eventId = '507f1f77bcf86cd799439021';
    const eventRepository = createMockEventRepository();
    eventRepository.findEventById.mockResolvedValue({
      _id: eventId,
      eventCode: 'EVT-01',
    });
    eventRepository.findEventByCode.mockResolvedValue({
      _id: '507f1f77bcf86cd799439099',
      eventCode: 'EVT-OTHER',
    });

    const eventService = createEventService({ eventRepository });

    await expect(
      eventService.updateEvent(eventId, { eventCode: 'evt-other' })
    ).rejects.toBeInstanceOf(ConflictError);
    expect(eventRepository.updateEventById).not.toHaveBeenCalled();
  });

  it('maps concurrent Mongo 11000 errors on updateEvent to ConflictError and throws NotFoundError when missing', async () => {
    const eventRepository = createMockEventRepository();
    const eventService = createEventService({ eventRepository });

    await expect(
      eventService.updateEvent('507f1f77bcf86cd799439099', { name: 'Ghost' })
    ).rejects.toBeInstanceOf(NotFoundError);

    eventRepository.findEventById.mockResolvedValue({ _id: 'evt-1', eventCode: 'EVT-01' });

    await expect(eventService.updateEvent('evt-1', {})).rejects.toBeInstanceOf(BadRequestError);

    const dupErr = new Error('dup');
    dupErr.code = 11000;
    eventRepository.updateEventById.mockRejectedValue(dupErr);

    await expect(
      eventService.updateEvent('evt-1', { eventCode: 'EVT-02' })
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('rejects updating an already-cancelled event with ConflictError', async () => {
    const eventId = '507f1f77bcf86cd799439021';
    const eventRepository = createMockEventRepository();
    eventRepository.findEventById.mockResolvedValue({
      _id: eventId,
      eventCode: 'EVT-01',
      status: EVENT_STATUS.CANCELLED,
    });
    const eventService = createEventService({ eventRepository });

    await expect(
      eventService.updateEvent(eventId, { name: 'Should Not Update' })
    ).rejects.toThrow('Cannot update a cancelled event');
    expect(eventRepository.updateEventById).not.toHaveBeenCalled();
  });
});

describe('EventService.addSeats', () => {
  it('atomically increments seats and returns updated DTO', async () => {
    const eventRepository = createMockEventRepository();
    const eventService = createEventService({ eventRepository });

    const updated = await eventService.addSeats('507f1f77bcf86cd799439021', 50);

    expect(eventRepository.incrementEventSeats).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439021',
      50,
      { requireScheduled: true }
    );
    expect(updated.seatsAvailable).toBe(130);
  });

  it('rejects non-positive or non-integer seat additions and throws NotFoundError when missing', async () => {
    const eventRepository = createMockEventRepository();
    const eventService = createEventService({ eventRepository });

    for (const badSeats of [0, -5, 2.5]) {
      await expect(
        eventService.addSeats('507f1f77bcf86cd799439021', badSeats)
      ).rejects.toBeInstanceOf(BadRequestError);
    }

    eventRepository.incrementEventSeats.mockResolvedValue(null);
    await expect(
      eventService.addSeats('507f1f77bcf86cd799439099', 10)
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('rejects adding seats to a cancelled event with ConflictError', async () => {
    const eventRepository = createMockEventRepository();
    eventRepository.incrementEventSeats.mockResolvedValue(null);
    eventRepository.findEventById.mockResolvedValue({
      _id: '507f1f77bcf86cd799439021',
      status: EVENT_STATUS.CANCELLED,
    });
    const eventService = createEventService({ eventRepository });

    await expect(
      eventService.addSeats('507f1f77bcf86cd799439021', 10)
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('EventService.deleteEvent', () => {
  it('deletes event when zero confirmed bookings exist', async () => {
    const eventId = '507f1f77bcf86cd799439021';
    const eventRepository = createMockEventRepository();
    eventRepository.findEventById.mockResolvedValue({ _id: eventId, eventCode: 'EVT-01' });
    const hasConfirmedBookings = vi.fn().mockResolvedValue(false);

    const eventService = createEventService({ eventRepository, hasConfirmedBookings });
    const deleted = await eventService.deleteEvent(eventId);

    expect(hasConfirmedBookings).toHaveBeenCalledWith(eventId);
    expect(eventRepository.deleteEventById).toHaveBeenCalledWith(eventId);
    expect(deleted.id).toBe(eventId);
  });

  it('rejects deletion with ConflictError when active confirmed bookings exist', async () => {
    const eventId = '507f1f77bcf86cd799439021';
    const eventRepository = createMockEventRepository();
    eventRepository.findEventById.mockResolvedValue({ _id: eventId, eventCode: 'EVT-01' });
    const hasConfirmedBookings = vi.fn().mockResolvedValue(true);

    const eventService = createEventService({ eventRepository, hasConfirmedBookings });

    await expect(eventService.deleteEvent(eventId)).rejects.toBeInstanceOf(ConflictError);
    expect(eventRepository.deleteEventById).not.toHaveBeenCalled();
  });

  it('throws NotFoundError when deleting a missing event', async () => {
    const eventRepository = createMockEventRepository();
    const eventService = createEventService({ eventRepository });

    await expect(
      eventService.deleteEvent('507f1f77bcf86cd799439099')
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('EventService.cancelEvent', () => {
  it('atomically marks event cancelled and cascades cancellation to confirmed bookings', async () => {
    const eventId = '507f1f77bcf86cd799439021';
    const eventRepository = createMockEventRepository();
    const cancelConfirmedBookingsForEvent = vi.fn().mockResolvedValue({ modifiedCount: 3 });

    const eventService = createEventService({
      eventRepository,
      cancelConfirmedBookingsForEvent,
    });

    const result = await eventService.cancelEvent(eventId);

    expect(eventRepository.cancelScheduledEvent).toHaveBeenCalledWith(eventId, {
      cancelledAt: expect.any(Date),
    });
    expect(cancelConfirmedBookingsForEvent).toHaveBeenCalledWith(eventId, {
      cancelledAt: expect.any(Date),
    });
    expect(result.event.status).toBe(EVENT_STATUS.CANCELLED);
    expect(result.event.cancelledAt).toBeInstanceOf(Date);
    expect(result.cancelledBookingsCount).toBe(3);
  });

  it('throws ConflictError when event is already cancelled without cascading twice', async () => {
    const eventId = '507f1f77bcf86cd799439021';
    const eventRepository = createMockEventRepository();
    eventRepository.cancelScheduledEvent.mockResolvedValue(null);
    eventRepository.findEventById.mockResolvedValue({
      _id: eventId,
      status: EVENT_STATUS.CANCELLED,
    });
    const cancelConfirmedBookingsForEvent = vi.fn();

    const eventService = createEventService({
      eventRepository,
      cancelConfirmedBookingsForEvent,
    });

    await expect(eventService.cancelEvent(eventId)).rejects.toBeInstanceOf(ConflictError);
    expect(cancelConfirmedBookingsForEvent).not.toHaveBeenCalled();
  });

  it('throws NotFoundError when event does not exist', async () => {
    const eventRepository = createMockEventRepository();
    eventRepository.cancelScheduledEvent.mockResolvedValue(null);
    eventRepository.findEventById.mockResolvedValue(null);

    const eventService = createEventService({ eventRepository });

    await expect(
      eventService.cancelEvent('507f1f77bcf86cd799439099')
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

