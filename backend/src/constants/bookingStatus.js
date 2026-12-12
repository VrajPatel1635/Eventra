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
