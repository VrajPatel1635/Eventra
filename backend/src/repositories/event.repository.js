import mongoose from 'mongoose';
import { BOOKING_STATUS } from '../constants/bookingStatus.js';
import { EVENT_STATUS } from '../constants/eventStatus.js';
import { Event } from '../models/event.js';
import { executePaginatedQuery } from '../utils/pagination.js';
import { escapeRegex } from '../utils/regex.js';

export const normalizeEventCode = (eventCode) => String(eventCode).trim().toUpperCase();

export const findEventByCode = (eventCode) =>
  Event.findOne({ eventCode: normalizeEventCode(eventCode) });

export const findEvents = ({ includePast = false, now = new Date(), pagination = null } = {}) => {
  const filter = includePast
    ? {}
    : { dateTime: { $gt: now }, status: { $ne: EVENT_STATUS.CANCELLED } };
  return executePaginatedQuery(Event, filter, {
    sort: { dateTime: 1, _id: 1 },
    pagination,
  });
};

const buildCaseInsensitiveContains = (value) => {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed ? { $regex: escapeRegex(trimmed), $options: 'i' } : null;
};

const buildRangeFilter = ({ gte, gt, lte }) => {
  const range = {};
  if (gte !== undefined) range.$gte = gte;
  if (gt !== undefined) range.$gt = gt;
  if (lte !== undefined) range.$lte = lte;
  return Object.keys(range).length > 0 ? range : null;
};

export const buildEventSearchFilter = (
  { name, venue, category, startDate, endDate, minPrice, maxPrice } = {},
  { now = new Date() } = {}
) => {
  const query = {};

  const nameRegex = buildCaseInsensitiveContains(name);
  if (nameRegex) query.name = nameRegex;

  const venueRegex = buildCaseInsensitiveContains(venue);
  if (venueRegex) query.venue = venueRegex;

  if (typeof category === 'string' && category.trim()) {
    query.category = category.trim().toLowerCase();
  }

  // Default to upcoming events when no explicit date window is specified.
  query.dateTime =
    startDate || endDate
      ? buildRangeFilter({
          gte: startDate ? new Date(startDate) : undefined,
          lte: endDate ? new Date(endDate) : undefined,
        })
      : { $gt: now };

  const priceRange = buildRangeFilter({ gte: minPrice, lte: maxPrice });
  if (priceRange) query.ticketPrice = priceRange;

  query.status = { $ne: EVENT_STATUS.CANCELLED };

  return query;
};

export const searchEvents = (filters = {}, { now = new Date(), pagination = null } = {}) => {
  const mongoFilter = buildEventSearchFilter(filters, { now });
  return executePaginatedQuery(Event, mongoFilter, {
    sort: { dateTime: 1, _id: 1 },
    pagination,
  });
};

export const findEventById = (id) => Event.findById(id);

export const createEvent = (eventData) =>
  Event.create({
    ...eventData,
    eventCode: normalizeEventCode(eventData.eventCode),
  });

export const updateEventById = (id, updateData) =>
  Event.findOneAndUpdate(
    { _id: id, status: { $ne: EVENT_STATUS.CANCELLED } },
    { $set: updateData },
    { returnDocument: 'after', runValidators: true }
  );

export const incrementEventSeats = (id, seats, { requireScheduled = false } = {}) => {
  const filter = requireScheduled
    ? { _id: id, status: { $ne: EVENT_STATUS.CANCELLED } }
    : { _id: id };

  return Event.findOneAndUpdate(
    filter,
    { $inc: { seatsAvailable: seats } },
    { returnDocument: 'after', runValidators: true }
  );
};

// Atomic conditional decrement guarantees concurrent buyers cannot oversell or book past/cancelled events.
export const reserveEventSeats = (id, tickets, { now = new Date() } = {}) =>
  Event.findOneAndUpdate(
    {
      _id: id,
      status: { $ne: EVENT_STATUS.CANCELLED },
      seatsAvailable: { $gte: tickets },
      dateTime: { $gt: now },
    },
    { $inc: { seatsAvailable: -tickets } },
    { returnDocument: 'after', runValidators: true }
  );

export const cancelScheduledEvent = (id, { cancelledAt = new Date() } = {}) =>
  Event.findOneAndUpdate(
    {
      _id: id,
      status: { $ne: EVENT_STATUS.CANCELLED },
    },
    {
      $set: {
        status: EVENT_STATUS.CANCELLED,
        cancelledAt,
      },
    },
    { returnDocument: 'after', runValidators: true }
  );

export const deleteEventById = (id) => Event.findByIdAndDelete(id);

export const hasConfirmedBookings = async (eventId) => {
  const objectId =
    typeof eventId === 'string' && mongoose.Types.ObjectId.isValid(eventId)
      ? new mongoose.Types.ObjectId(eventId)
      : eventId;

  const activeBooking = await mongoose.connection
    .collection('bookings')
    .findOne({ event: objectId, status: BOOKING_STATUS.CONFIRMED }, { projection: { _id: 1 } });

  return Boolean(activeBooking);
};

