import { ROLES } from '../../src/constants/roles.js';
import { User } from '../../src/models/user.js';
import { hashPassword } from '../../src/services/auth.service.js';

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
