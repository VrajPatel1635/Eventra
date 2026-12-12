export const ROLES = Object.freeze({
  USER: 'user',
  ADMIN: 'admin',
});

export const EVENT_CATEGORIES = Object.freeze({
  CONCERT: 'concert',
  CONFERENCE: 'conference',
  SPORTS: 'sports',
  THEATRE: 'theatre',
  WORKSHOP: 'workshop',
  FESTIVAL: 'festival',
  OTHER: 'other',
});

export const EVENT_CATEGORY_OPTIONS = Object.freeze([
  { value: EVENT_CATEGORIES.CONCERT, label: 'Concert' },
  { value: EVENT_CATEGORIES.CONFERENCE, label: 'Conference' },
  { value: EVENT_CATEGORIES.SPORTS, label: 'Sports' },
  { value: EVENT_CATEGORIES.THEATRE, label: 'Theatre' },
  { value: EVENT_CATEGORIES.WORKSHOP, label: 'Workshop' },
  { value: EVENT_CATEGORIES.FESTIVAL, label: 'Festival' },
  { value: EVENT_CATEGORIES.OTHER, label: 'Other' },
]);

export const EVENT_STATUS = Object.freeze({
  SCHEDULED: 'scheduled',
  CANCELLED: 'cancelled',
});

export const BOOKING_STATUS = Object.freeze({
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
});

export const REFUND_STATUS = Object.freeze({
  NOT_APPLICABLE: 'not_applicable',
  PENDING: 'pending',
  PROCESSED: 'processed',
});

export const LOW_SEATS_THRESHOLD = 10;
export const MAX_PAGE_LIMIT = 100;

