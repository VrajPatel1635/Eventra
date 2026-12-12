import { format, isValid } from 'date-fns';
import { EVENT_STATUS, LOW_SEATS_THRESHOLD } from './constants.js';

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const formatINR = (amount, { freeLabel = null } = {}) => {
  const numeric = Number(amount ?? 0);
  if (!Number.isFinite(numeric)) {
    return inrWholeFormatter.format(0);
  }

  if (freeLabel && numeric === 0) {
    return freeLabel;
  }

  return Number.isInteger(numeric)
    ? inrWholeFormatter.format(numeric)
    : inrDecimalFormatter.format(numeric);
};

export const parseDateSafe = (value) => {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return isValid(parsed) ? parsed : null;
};

export const formatEventDate = (value, fallback = '—') => {
  const date = parseDateSafe(value);
  return date ? format(date, 'EEE, dd MMM yyyy') : fallback;
};

export const formatEventTime = (value, fallback = '—') => {
  const date = parseDateSafe(value);
  return date ? format(date, 'hh:mm a') : fallback;
};

export const formatEventDateTime = (value, fallback = '—') => {
  const date = parseDateSafe(value);
  return date ? format(date, 'EEE, dd MMM yyyy · hh:mm a') : fallback;
};

export const formatCompactTimestamp = (value, fallback = '—') => {
  const date = parseDateSafe(value);
  return date ? format(date, 'dd MMM yyyy, HH:mm') : fallback;
};

export const toDateTimeLocalValue = (value) => {
  const date = parseDateSafe(value);
  return date ? format(date, "yyyy-MM-dd'T'HH:mm") : '';
};

export const isEventCancelled = (event) => event?.status === EVENT_STATUS.CANCELLED;

export const isEventStarted = (eventOrDate, now = new Date()) => {
  const rawDate =
    eventOrDate && typeof eventOrDate === 'object' && !(eventOrDate instanceof Date)
      ? eventOrDate.dateTime
      : eventOrDate;
  const parsed = parseDateSafe(rawDate);
  if (!parsed) return false;
  return parsed.getTime() <= now.getTime();
};

export const isSoldOut = (event) => Number(event?.seatsAvailable ?? 0) <= 0;

export const isLowSeats = (event) => {
  const seats = Number(event?.seatsAvailable ?? 0);
  return seats > 0 && seats <= LOW_SEATS_THRESHOLD;
};

export const getEventAvailabilityState = (event, now = new Date()) => {
  if (isEventCancelled(event)) return 'cancelled';
  if (isEventStarted(event, now)) return 'started';
  if (isSoldOut(event)) return 'sold_out';
  if (isLowSeats(event)) return 'limited';
  return 'available';
};

