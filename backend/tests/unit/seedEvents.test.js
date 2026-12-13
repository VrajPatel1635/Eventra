import { describe, expect, it, vi } from 'vitest';
import { createEventSchema } from '../../src/schemas/event.js';
import { buildSeedEvents, seedEvents } from '../../src/scripts/seedEvents.js';

describe('seedEvents CLI helper', () => {
  it('builds 8-10 realistic Indian events covering required categories and UI states', () => {
    const referenceNow = new Date('2026-12-13T08:00:00.000Z');
    const items = buildSeedEvents(referenceNow);

    expect(items.length).toBeGreaterThanOrEqual(8);
    expect(items.length).toBeLessThanOrEqual(10);

    const categories = new Set(items.map((item) => item.category));
    for (const requiredCategory of [
      'concert',
      'conference',
      'sports',
      'theatre',
      'workshop',
      'festival',
    ]) {
      expect(categories.has(requiredCategory)).toBe(true);
    }

    // All seeded items must satisfy the same Zod creation contract used by the API.
    for (const item of items) {
      expect(() => createEventSchema.parse(item)).not.toThrow();
    }

    const upcoming = items.filter((item) => new Date(item.dateTime) > referenceNow);
    const past = items.filter((item) => new Date(item.dateTime) <= referenceNow);
    const lowSeatUpcoming = upcoming.filter(
      (item) => item.seatsAvailable > 0 && item.seatsAvailable <= 10
    );
    const soldOutUpcoming = upcoming.filter((item) => item.seatsAvailable === 0);
    const availableUpcoming = upcoming.filter((item) => item.seatsAvailable > 10);
    const freeEvents = items.filter((item) => item.ticketPrice === 0);

    expect(availableUpcoming.length).toBeGreaterThanOrEqual(1);
    expect(lowSeatUpcoming.length).toBeGreaterThanOrEqual(1);
    expect(soldOutUpcoming.length).toBeGreaterThanOrEqual(1);
    expect(freeEvents.length).toBeGreaterThanOrEqual(1);
    expect(past.length).toBe(1);
  });

  it('creates missing events and skips existing eventCodes idempotently', async () => {
    const store = new Map();
    let seq = 1;

    const eventRepository = {
      findEventByCode: vi.fn(async (code) => store.get(String(code).trim().toUpperCase()) ?? null),
      createEvent: vi.fn(async (data) => {
        const normalizedCode = String(data.eventCode).trim().toUpperCase();
        const saved = {
          _id: `event-id-${seq++}`,
          ...data,
          eventCode: normalizedCode,
          status: 'scheduled',
          cancelledAt: null,
          createdAt: new Date('2026-12-13T08:00:00.000Z'),
          updatedAt: new Date('2026-12-13T08:00:00.000Z'),
        };
        store.set(normalizedCode, saved);
        return saved;
      }),
    };

    const customEvents = [
      {
        eventCode: ' evt-ind-01 ',
        name: 'First Event',
        venue: 'Mumbai Arena',
        category: 'concert',
        dateTime: new Date('2027-01-10T13:30:00.000Z'),
        ticketPrice: 1499,
        seatsAvailable: 100,
      },
      {
        eventCode: 'EVT-IND-02',
        name: 'Second Event',
        venue: 'Bengaluru Hall',
        category: 'conference',
        dateTime: new Date('2027-01-12T04:30:00.000Z'),
        ticketPrice: 0,
        seatsAvailable: 5,
      },
    ];

    const firstRun = await seedEvents({ events: customEvents, eventRepository });
    expect(firstRun.createdCount).toBe(2);
    expect(firstRun.unchangedCount).toBe(0);
    expect(eventRepository.createEvent).toHaveBeenCalledTimes(2);
    expect(firstRun.created[0].eventCode).toBe('EVT-IND-01');

    const secondRun = await seedEvents({ events: customEvents, eventRepository });
    expect(secondRun.createdCount).toBe(0);
    expect(secondRun.unchangedCount).toBe(2);
    expect(eventRepository.createEvent).toHaveBeenCalledTimes(2);
  });

  it('handles partial overlap cleanly by creating only absent eventCodes', async () => {
    const existingEvent = {
      _id: 'existing-1',
      eventCode: 'EVT-IND-01',
      name: 'Existing Event',
      venue: 'Delhi Stadium',
      category: 'sports',
      dateTime: new Date('2027-02-01T14:00:00.000Z'),
      ticketPrice: 799,
      seatsAvailable: 40,
      status: 'scheduled',
      cancelledAt: null,
    };

    const eventRepository = {
      findEventByCode: vi.fn(async (code) =>
        code === 'EVT-IND-01' ? existingEvent : null
      ),
      createEvent: vi.fn(async (data) => ({
        _id: 'created-2',
        ...data,
        status: 'scheduled',
        cancelledAt: null,
      })),
    };

    const result = await seedEvents({
      events: [
        {
          eventCode: 'EVT-IND-01',
          name: 'Duplicate Event',
          venue: 'Delhi Stadium',
          category: 'sports',
          dateTime: new Date('2027-02-01T14:00:00.000Z'),
          ticketPrice: 799,
          seatsAvailable: 40,
        },
        {
          eventCode: 'evt-ind-02',
          name: 'New Workshop',
          venue: 'Hyderabad Auditorium',
          category: 'workshop',
          dateTime: new Date('2027-02-05T05:00:00.000Z'),
          ticketPrice: 999,
          seatsAvailable: 20,
        },
      ],
      eventRepository,
    });

    expect(result.createdCount).toBe(1);
    expect(result.unchangedCount).toBe(1);
    expect(result.created[0].eventCode).toBe('EVT-IND-02');
    expect(result.unchanged[0].id).toBe('existing-1');
    expect(eventRepository.createEvent).toHaveBeenCalledTimes(1);
  });
});

