import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { getDatabaseUri, loadEnv } from '../config/env.js';
import { EVENT_CATEGORIES } from '../constants/eventCategories.js';
import * as defaultEventRepository from '../repositories/event.repository.js';
import { normalizeEventCode } from '../repositories/event.repository.js';
import { toEventDto } from '../services/event.service.js';

const shiftDaysAtUtcTime = (now, daysOffset, utcHour, utcMinute) =>
  new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + daysOffset,
      utcHour,
      utcMinute,
      0,
      0
    )
  );

/**
 * Generates curated Indian events spanning all major categories, INR price points
 * (including free entry), seat availability states, and one completed showtime.
 */
export const buildSeedEvents = (now = new Date()) => [
  {
    eventCode: 'EVT-IND-01',
    name: 'A.R. Rahman — Sufiyana Live Arena',
    venue: 'Jawaharlal Nehru Stadium, New Delhi',
    category: EVENT_CATEGORIES.CONCERT,
    dateTime: shiftDaysAtUtcTime(now, 12, 13, 30),
    ticketPrice: 2499,
    seatsAvailable: 140,
  },
  {
    eventCode: 'EVT-IND-02',
    name: 'Bengaluru AI & Distributed Systems Summit',
    venue: 'Bangalore International Exhibition Centre, Bengaluru',
    category: EVENT_CATEGORIES.CONFERENCE,
    dateTime: shiftDaysAtUtcTime(now, 18, 4, 0),
    ticketPrice: 3999,
    seatsAvailable: 85,
  },
  {
    eventCode: 'EVT-IND-03',
    name: 'Pro Kabaddi Qualifier: Mumbai vs Pune',
    venue: 'Sardar Vallabhbhai Patel Indoor Stadium, Mumbai',
    category: EVENT_CATEGORIES.SPORTS,
    dateTime: shiftDaysAtUtcTime(now, 6, 14, 0),
    ticketPrice: 899,
    seatsAvailable: 6,
  },
  {
    eventCode: 'EVT-IND-04',
    name: 'Mughal-e-Azam: The Grand Musical',
    venue: 'Nita Mukesh Ambani Cultural Centre, Mumbai',
    category: EVENT_CATEGORIES.THEATRE,
    dateTime: shiftDaysAtUtcTime(now, 9, 13, 30),
    ticketPrice: 1750,
    seatsAvailable: 0,
  },
  {
    eventCode: 'EVT-IND-05',
    name: 'Prateek Kuhad — Silhouettes Unplugged',
    venue: 'Royal Opera House, Mumbai',
    category: EVENT_CATEGORIES.CONCERT,
    dateTime: shiftDaysAtUtcTime(now, 15, 14, 30),
    ticketPrice: 1999,
    seatsAvailable: 4,
  },
  {
    eventCode: 'EVT-IND-06',
    name: 'Open-Source Node.js & Systems Workshop',
    venue: 'T-Hub Phase 2 Auditorium, Hyderabad',
    category: EVENT_CATEGORIES.WORKSHOP,
    dateTime: shiftDaysAtUtcTime(now, 21, 5, 0),
    ticketPrice: 0,
    seatsAvailable: 60,
  },
  {
    eventCode: 'EVT-IND-07',
    name: 'Jaipur Heritage Literature & Folk Festival',
    venue: 'Diggi Palace Lawns, Jaipur',
    category: EVENT_CATEGORIES.FESTIVAL,
    dateTime: shiftDaysAtUtcTime(now, 28, 4, 30),
    ticketPrice: 499,
    seatsAvailable: 220,
  },
  {
    eventCode: 'EVT-IND-08',
    name: 'Handmade Ceramic Wheel & Glaze Intensive',
    venue: 'Kala Ghoda Studio Loft, Mumbai',
    category: EVENT_CATEGORIES.WORKSHOP,
    dateTime: shiftDaysAtUtcTime(now, 24, 5, 30),
    ticketPrice: 1299,
    seatsAvailable: 24,
  },
  {
    eventCode: 'EVT-IND-09',
    name: 'Indie Acoustic Sessions: Pune Courtyard',
    venue: 'Bal Gandharva Rang Mandir, Pune',
    category: EVENT_CATEGORIES.CONCERT,
    dateTime: shiftDaysAtUtcTime(now, -5, 13, 30),
    ticketPrice: 799,
    seatsAvailable: 18,
  },
];

export const seedEvents = async ({
  events = buildSeedEvents(),
  eventRepository = defaultEventRepository,
} = {}) => {
  const created = [];
  const unchanged = [];

  for (const item of events) {
    const normalizedCode = normalizeEventCode(item.eventCode);
    const existing = await eventRepository.findEventByCode(normalizedCode);

    if (existing) {
      unchanged.push(toEventDto(existing));
      continue;
    }

    const saved = await eventRepository.createEvent({
      ...item,
      eventCode: normalizedCode,
    });
    created.push(toEventDto(saved));
  }

  return {
    createdCount: created.length,
    unchangedCount: unchanged.length,
    created,
    unchanged,
  };
};

const isDirectExecution = () =>
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution()) {
  (async () => {
    try {
      const env = loadEnv();
      await connectDatabase(getDatabaseUri(env));
      const result = await seedEvents();
      console.log(
        `Events seed complete: ${result.createdCount} created, ${result.unchangedCount} unchanged.`
      );
    } catch (err) {
      console.error('Failed to seed events:', err.message);
      process.exitCode = 1;
    } finally {
      await disconnectDatabase().catch(() => {});
    }
  })();
}

