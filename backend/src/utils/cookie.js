import { getEnv } from '../config/env.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const REFRESH_COOKIE_PATH = '/api/auth';

export const getRefreshCookieName = (env = getEnv()) => env.REFRESH_COOKIE_NAME;

export const getClearRefreshCookieOptions = (env = getEnv()) => ({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: env.COOKIE_SAME_SITE,
  path: REFRESH_COOKIE_PATH,
});

export const getRefreshCookieOptions = (env = getEnv()) => ({
  ...getClearRefreshCookieOptions(env),
  maxAge: env.REFRESH_TOKEN_TTL_DAYS * MS_PER_DAY,
});

export const attachRefreshCookie = (res, refreshToken, env = getEnv()) => {
  res.cookie(getRefreshCookieName(env), refreshToken, getRefreshCookieOptions(env));
};

export const clearRefreshCookie = (res, env = getEnv()) => {
  res.clearCookie(getRefreshCookieName(env), getClearRefreshCookieOptions(env));
};

