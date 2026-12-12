const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const NAME_MAX_LENGTH = 100;

export const validateEmail = (email) => {
  const normalized = String(email ?? '').trim();
  if (!normalized) return 'Email is required';
  if (!EMAIL_PATTERN.test(normalized)) return 'Invalid email address';
  return '';
};

export const validateName = (name) => {
  const normalized = String(name ?? '').trim();
  if (!normalized) return 'Name is required';
  if (normalized.length > NAME_MAX_LENGTH) {
    return `Name must be at most ${NAME_MAX_LENGTH} characters`;
  }
  return '';
};

export const validateLoginPassword = (password) => {
  const raw = String(password ?? '');
  if (!raw) return 'Password is required';
  return '';
};

export const validateRegisterPassword = (password) => {
  const raw = String(password ?? '');
  if (!raw) return 'Password is required';
  if (raw.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
  }
  if (raw.length > PASSWORD_MAX_LENGTH) {
    return `Password must be at most ${PASSWORD_MAX_LENGTH} characters`;
  }
  return '';
};

const compactErrors = (fieldMap) => {
  const errors = {};
  for (const [key, message] of Object.entries(fieldMap)) {
    if (message) errors[key] = message;
  }
  return errors;
};

export const validateLoginForm = ({ email, password }) => {
  const errors = compactErrors({
    email: validateEmail(email),
    password: validateLoginPassword(password),
  });

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
    values: {
      email: String(email ?? '').trim().toLowerCase(),
      password: String(password ?? ''),
    },
  };
};

export const validateRegisterForm = ({ name, email, password }) => {
  const errors = compactErrors({
    name: validateName(name),
    email: validateEmail(email),
    password: validateRegisterPassword(password),
  });

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
    values: {
      name: String(name ?? '').trim(),
      email: String(email ?? '').trim().toLowerCase(),
      password: String(password ?? ''),
    },
  };
};

export const extractApiFieldErrors = (error) => {
  const issues = error?.response?.data?.errors;
  if (!Array.isArray(issues)) return {};

  const fieldErrors = {};
  for (const issue of issues) {
    if (issue?.field && issue.field !== 'root' && !fieldErrors[issue.field]) {
      fieldErrors[issue.field] = issue.message;
    }
  }
  return fieldErrors;
};

const AUTH_ROUTES = ['/login', '/register'];

export const resolveAuthRedirectTarget = (fromLocation, fallback = '/events') => {
  if (!fromLocation?.pathname || AUTH_ROUTES.includes(fromLocation.pathname)) {
    return fallback;
  }
  return `${fromLocation.pathname}${fromLocation.search || ''}`;
};

export const getEventFilterError = (filters = {}) => {
  const { startDate, endDate, minPrice, maxPrice } = filters;

  if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
    return 'Start date cannot be after end date';
  }

  const hasMin = String(minPrice ?? '').trim() !== '';
  const hasMax = String(maxPrice ?? '').trim() !== '';
  const parsedMin = hasMin ? Number(minPrice) : null;
  const parsedMax = hasMax ? Number(maxPrice) : null;

  if (hasMin && (!Number.isFinite(parsedMin) || parsedMin < 0)) {
    return 'Minimum INR price cannot be negative';
  }

  if (hasMax && (!Number.isFinite(parsedMax) || parsedMax < 0)) {
    return 'Maximum INR price cannot be negative';
  }

  if (parsedMin !== null && parsedMax !== null && parsedMin > parsedMax) {
    return 'Minimum INR price cannot exceed maximum INR price';
  }

  return '';
};

export const validateTicketSelection = (rawValue, seatsAvailable) => {
  const trimmed = String(rawValue ?? '').trim();
  if (!trimmed) return 'Enter number of tickets';

  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return 'Ticket count must be a whole number of at least 1';
  }

  if (typeof seatsAvailable === 'number' && parsed > seatsAvailable) {
    return seatsAvailable === 0
      ? 'This event is sold out'
      : `Only ${seatsAvailable} seat(s) remaining`;
  }

  return '';
};
