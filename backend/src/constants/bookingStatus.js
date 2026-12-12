export const BOOKING_STATUS = Object.freeze({
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
});

export const BOOKING_STATUS_VALUES = Object.freeze(Object.values(BOOKING_STATUS));

export const CANCELLATION_ACTORS = Object.freeze({
  USER: 'user',
  ADMIN: 'admin',
});

export const CANCELLATION_ACTOR_VALUES = Object.freeze(Object.values(CANCELLATION_ACTORS));

export const REFUND_STATUS = Object.freeze({
  NOT_APPLICABLE: 'not_applicable',
  PENDING: 'pending',
  PROCESSED: 'processed',
});

export const REFUND_STATUS_VALUES = Object.freeze(Object.values(REFUND_STATUS));
