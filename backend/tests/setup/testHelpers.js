export const buildRegisterPayload = (overrides = {}) => ({
  name: 'Alice Walker',
  email: 'alice@example.com',
  password: 'Password123!',
  ...overrides,
});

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

