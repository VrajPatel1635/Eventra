const REGEX_SPECIAL_CHARS = /[.*+?^${}()|[\]\\]/g;

export const escapeRegex = (value) => String(value).replace(REGEX_SPECIAL_CHARS, '\\$&');

