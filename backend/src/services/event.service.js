import { ConflictError } from '../errors/AppError.js';
import * as defaultEventRepository from '../repositories/event.repository.js';
import { normalizeEventCode } from '../repositories/event.repository.js';

export const toEventDto = (event) => {
  if (!event) return null;

  return {
    id: String(event._id ?? event.id),
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: event.ticketPrice,
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
};

const isDuplicateKeyError = (err) => err?.code === 11000 || err?.cause?.code === 11000;

export const createEventService = ({ eventRepository = defaultEventRepository } = {}) => {
  const createEvent = async (input) => {
    const eventCode = normalizeEventCode(input.eventCode);
    const existing = await eventRepository.findEventByCode(eventCode);

    if (existing) {
      throw new ConflictError(`Event with code "${eventCode}" already exists`);
    }

    try {
      const created = await eventRepository.createEvent({
        eventCode,
        name: input.name.trim(),
        venue: input.venue.trim(),
        category: input.category.trim().toLowerCase(),
        dateTime: input.dateTime instanceof Date ? input.dateTime : new Date(input.dateTime),
        ticketPrice: input.ticketPrice,
        seatsAvailable: input.seatsAvailable,
      });

      return toEventDto(created);
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ConflictError(`Event with code "${eventCode}" already exists`);
      }
      throw err;
    }
  };

  return {
    createEvent,
  };
};

export const eventService = createEventService();
