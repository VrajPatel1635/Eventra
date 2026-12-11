import { describe, expect, it, vi } from 'vitest';
import { EVENT_CATEGORIES } from '../../src/constants/eventCategories.js';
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

    const events = await eventService.listEvents({
      includePast: true,
      role: ROLES.USER,
    });

    expect(eventRepository.findEvents).toHaveBeenCalledWith({ includePast: false });
    expect(events).toHaveLength(1);
    expect(events[0].id).toBe('evt-1');
  });

  it('passes includePast=true to repository only when caller is admin', async () => {
    const eventRepository = createMockEventRepository();
    const eventService = createEventService({ eventRepository });

    await eventService.listEvents({
      includePast: true,
      role: ROLES.ADMIN,
    });

    expect(eventRepository.findEvents).toHaveBeenCalledWith({ includePast: true });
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

    const results = await eventService.searchEvents({ category: 'concert', maxPrice: 600 });

    expect(eventRepository.searchEvents).toHaveBeenCalledWith({
      category: 'concert',
      maxPrice: 600,
    });
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('evt-search-1');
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

