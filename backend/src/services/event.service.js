import { EVENT_STATUS } from '../constants/eventStatus.js';
import { ROLES } from '../constants/roles.js';
import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError.js';
import * as defaultBookingRepository from '../repositories/booking.repository.js';
import * as defaultEventRepository from '../repositories/event.repository.js';
import { normalizeEventCode } from '../repositories/event.repository.js';
import { formatPaginatedResponse, resolvePagination } from '../utils/pagination.js';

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
    status: event.status ?? EVENT_STATUS.SCHEDULED,
    cancelledAt: event.cancelledAt ?? null,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
};

const isDuplicateKeyError = (err) => err?.code === 11000 || err?.cause?.code === 11000;

const normalizeEventFields = (input) => {
  const normalized = {};

  if (input.eventCode !== undefined) normalized.eventCode = normalizeEventCode(input.eventCode);
  if (input.name !== undefined) normalized.name = input.name.trim();
  if (input.venue !== undefined) normalized.venue = input.venue.trim();
  if (input.category !== undefined) normalized.category = input.category.trim().toLowerCase();
  if (input.dateTime !== undefined) {
    normalized.dateTime =
      input.dateTime instanceof Date ? input.dateTime : new Date(input.dateTime);
  }
  if (input.ticketPrice !== undefined) normalized.ticketPrice = input.ticketPrice;
  if (input.seatsAvailable !== undefined) normalized.seatsAvailable = input.seatsAvailable;

  return normalized;
};

export const createEventService = ({
  eventRepository = defaultEventRepository,
  hasConfirmedBookings = eventRepository.hasConfirmedBookings,
  cancelConfirmedBookingsForEvent = defaultBookingRepository.cancelConfirmedBookingsForEvent,
} = {}) => {
  const requireEventById = async (eventId) => {
    const event = await eventRepository.findEventById(eventId);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    return event;
  };

  const ensureUniqueEventCode = async (eventCode, { excludeEventId } = {}) => {
    const existing = await eventRepository.findEventByCode(eventCode);
    if (
      existing &&
      (!excludeEventId || String(existing._id ?? existing.id) !== String(excludeEventId))
    ) {
      throw new ConflictError(`Event with code "${eventCode}" already exists`);
    }
  };

  const createEvent = async (input) => {
    const payload = normalizeEventFields(input);
    await ensureUniqueEventCode(payload.eventCode);

    try {
      const created = await eventRepository.createEvent(payload);
      return toEventDto(created);
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ConflictError(`Event with code "${payload.eventCode}" already exists`);
      }
      throw err;
    }
  };

  const listEvents = async ({ includePast = false, role, page, limit } = {}) => {
    // Only admins may inspect past/cancelled events; non-admin callers always see upcoming scheduled events.
    const shouldIncludePast = Boolean(includePast) && role === ROLES.ADMIN;
    const pagination = resolvePagination({ page, limit });
    const result = await eventRepository.findEvents({
      includePast: shouldIncludePast,
      ...(pagination ? { pagination } : {}),
    });
    return formatPaginatedResponse(result, 'events', toEventDto);
  };

  const getEventById = async (eventId) => {
    const event = await requireEventById(eventId);
    return toEventDto(event);
  };

  const searchEvents = async (filters = {}) => {
    const { page, limit, ...searchFilters } = filters;

    if (
      searchFilters.startDate &&
      searchFilters.endDate &&
      new Date(searchFilters.startDate) > new Date(searchFilters.endDate)
    ) {
      throw new BadRequestError('startDate cannot be after endDate');
    }

    if (
      searchFilters.minPrice !== undefined &&
      searchFilters.maxPrice !== undefined &&
      searchFilters.minPrice > searchFilters.maxPrice
    ) {
      throw new BadRequestError('minPrice cannot be greater than maxPrice');
    }

    const pagination = resolvePagination({ page, limit });
    const result = await eventRepository.searchEvents(
      searchFilters,
      ...(pagination ? [{ pagination }] : [])
    );
    return formatPaginatedResponse(result, 'events', toEventDto);
  };

  const updateEvent = async (eventId, input) => {
    const existing = await requireEventById(eventId);
    if (existing.status === EVENT_STATUS.CANCELLED) {
      throw new ConflictError('Cannot update a cancelled event');
    }

    const updates = normalizeEventFields(input);

    if (Object.keys(updates).length === 0) {
      throw new BadRequestError('At least one field must be provided for update');
    }

    if (updates.eventCode !== undefined) {
      await ensureUniqueEventCode(updates.eventCode, { excludeEventId: eventId });
    }

    try {
      const updated = await eventRepository.updateEventById(eventId, updates);
      if (!updated) {
        const latest = await requireEventById(eventId);
        if (latest.status === EVENT_STATUS.CANCELLED) {
          throw new ConflictError('Cannot update a cancelled event');
        }
        throw new NotFoundError('Event not found');
      }
      return toEventDto(updated);
    } catch (err) {
      if (isDuplicateKeyError(err) && updates.eventCode) {
        throw new ConflictError(`Event with code "${updates.eventCode}" already exists`);
      }
      throw err;
    }
  };

  const addSeats = async (eventId, seats) => {
    if (!Number.isInteger(seats) || seats < 1) {
      throw new BadRequestError('Seats must be a positive whole number');
    }

    const updated = await eventRepository.incrementEventSeats(eventId, seats, {
      requireScheduled: true,
    });
    if (!updated) {
      const existing = await requireEventById(eventId);
      if (existing.status === EVENT_STATUS.CANCELLED) {
        throw new ConflictError('Cannot add seats to a cancelled event');
      }
      throw new NotFoundError('Event not found');
    }
    return toEventDto(updated);
  };

  /**
   * Marks a scheduled event cancelled and cascades cancellation to all active
   * confirmed bookings while preserving existing records for refund auditing.
   */
  const cancelEvent = async (eventId) => {
    const cancelledAt = new Date();
    const cancelledEvent = await eventRepository.cancelScheduledEvent(eventId, { cancelledAt });

    if (!cancelledEvent) {
      const existing = await requireEventById(eventId);
      if (existing.status === EVENT_STATUS.CANCELLED) {
        throw new ConflictError('Event is already cancelled');
      }
      throw new ConflictError('Unable to cancel event');
    }

    const cascadeResult = await cancelConfirmedBookingsForEvent(eventId, { cancelledAt });

    return {
      event: toEventDto(cancelledEvent),
      cancelledBookingsCount: cascadeResult?.modifiedCount ?? 0,
    };
  };

  const deleteEvent = async (eventId) => {
    await requireEventById(eventId);

    const activeBookingsExist = await hasConfirmedBookings(eventId);
    if (activeBookingsExist) {
      throw new ConflictError('Cannot delete event with active confirmed bookings');
    }

    const deleted = await eventRepository.deleteEventById(eventId);
    if (!deleted) {
      throw new NotFoundError('Event not found');
    }
    return toEventDto(deleted);
  };

  return {
    createEvent,
    listEvents,
    getEventById,
    searchEvents,
    updateEvent,
    addSeats,
    cancelEvent,
    deleteEvent,
  };
};

export const eventService = createEventService();
