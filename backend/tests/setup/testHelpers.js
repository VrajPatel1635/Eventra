import { ROLES } from '../../src/constants/roles.js';
import { Event } from '../../src/models/event.js';
import { User } from '../../src/models/user.js';
import { hashPassword } from '../../src/services/auth.service.js';
import { signAccessToken } from '../../src/utils/jwt.js';

export const buildRegisterPayload = (overrides = {}) => ({
  name: 'Alice Walker',
  email: 'alice@example.com',
  password: 'Password123!',
  ...overrides,
});

export const buildLoginPayload = (overrides = {}) => ({
  email: 'alice@example.com',
  password: 'Password123!',
  ...overrides,
});

export const buildEventPayload = (overrides = {}) => ({
  eventCode: 'EVT-101',
  name: 'Midnight Synth Live',
  venue: 'Indiranagar Loft, Bengaluru',
  category: 'concert',
  dateTime: '2027-06-15T19:30:00.000Z',
  ticketPrice: 1499,
  seatsAvailable: 120,
  ...overrides,
});

export const seedTestUser = async ({
  name = 'Test User',
  email = 'user@example.com',
  password = 'Password123!',
  role = ROLES.USER,
} = {}) => {
  const passwordHash = await hashPassword(password);
  const user = await User.create({
    name,
    email: email.trim().toLowerCase(),
    passwordHash,
    role,
  });

  return { user, plainPassword: password };
};

export const seedAuthenticatedUser = async (overrides = {}) => {
  const { user, plainPassword } = await seedTestUser(overrides);
  const accessToken = signAccessToken({ sub: String(user._id), role: user.role });
  return { user, plainPassword, accessToken };
};

export const seedTestEvent = async (overrides = {}) => {
  const payload = buildEventPayload(overrides);
  return Event.create({
    ...payload,
    eventCode: payload.eventCode.trim().toUpperCase(),
  });
};

export const extractCookieMap = (setCookieHeaders = []) => {
  const cookies = {};
  for (const header of setCookieHeaders) {
    const [pair] = header.split(';');
    const eqIndex = pair.indexOf('=');
    if (eqIndex > 0) {
      const key = pair.slice(0, eqIndex).trim();
      const value = pair.slice(eqIndex + 1).trim();
      cookies[key] = value;
    }
  }
  return cookies;
};
