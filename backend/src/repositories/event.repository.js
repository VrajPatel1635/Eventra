import { Event } from '../models/event.js';

export const normalizeEventCode = (eventCode) => String(eventCode).trim().toUpperCase();

export const findEventByCode = (eventCode) =>
  Event.findOne({ eventCode: normalizeEventCode(eventCode) });

export const createEvent = (eventData) =>
  Event.create({
    ...eventData,
    eventCode: normalizeEventCode(eventData.eventCode),
  });

