import { describe, expect, it, vi } from 'vitest';
import { EVENT_CATEGORIES } from '../../src/constants/eventCategories.js';
import { ROLES } from '../../src/constants/roles.js';
import { ConflictError, NotFoundError } from '../../src/errors/AppError.js';
import { createEventService, toEventDto } from '../../src/services/event.service.js';

const createMockEventRepository = () => ({
  findEventByCode: vi.fn().mockResolvedValue(null),
  findEvents: vi.fn().mockResolvedValue([]),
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

