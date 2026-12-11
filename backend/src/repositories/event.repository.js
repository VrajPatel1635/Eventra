import { Event } from '../models/event.js';

export const normalizeEventCode = (eventCode) => String(eventCode).trim().toUpperCase();

export const findEventByCode = (eventCode) =>
  Event.findOne({ eventCode: normalizeEventCode(eventCode) });

export const findEvents = ({ includePast = false, now = new Date() } = {}) => {
  const filter = includePast ? {} : { dateTime: { $gt: now } };
  return Event.find(filter).sort({ dateTime: 1, _id: 1 });
};

export const findEventById = (id) => Event.findById(id);

export const createEvent = (eventData) =>
  Event.create({
    ...eventData,
    eventCode: normalizeEventCode(eventData.eventCode),
  });

