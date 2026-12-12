import axios from 'axios';

const API_BASE_URL = String(import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(
  /\/+$/,
  ''
);

const AUTH_REFRESH_SKIP_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

let inMemoryAccessToken = null;
let activeRefreshPromise = null;
let sessionCallbacks = {
  onTokenRefreshed: null,
  onRefreshFailed: null,
};

export const setAccessToken = (token) => {
  inMemoryAccessToken = token || null;
};

export const getAccessToken = () => inMemoryAccessToken;

export const clearAccessToken = () => {
  inMemoryAccessToken = null;
};

export const registerSessionCallbacks = (callbacks = {}) => {
  sessionCallbacks = {
    onTokenRefreshed: callbacks.onTokenRefreshed ?? null,
    onRefreshFailed: callbacks.onRefreshFailed ?? null,
  };
};

export const cleanQueryParams = (params = {}) => {
  const cleaned = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' && value.trim() === '') continue;
    cleaned[key] = value;
  }
  return cleaned;
};

export const isRequestCanceled = (error) =>
  axios.isCancel(error) ||
  error?.code === 'ERR_CANCELED' ||
  error?.name === 'CanceledError' ||
  error?.name === 'AbortError';

export const getApiErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  const firstValidationError = error?.response?.data?.errors?.[0]?.message;
  if (firstValidationError) return firstValidationError;

  const responseMessage = error?.response?.data?.message;
  if (responseMessage) return responseMessage;

  return error?.message || fallback;
};

const shouldSkipAuthRefresh = (requestUrl = '') => {
  const normalizedUrl = String(requestUrl);
  return AUTH_REFRESH_SKIP_PATHS.some((path) => normalizedUrl.includes(path));
};

const setAuthorizationHeader = (config, token) => {
  if (!config.headers) {
    config.headers = {};
  }

  if (typeof config.headers.set === 'function') {
    config.headers.set('Authorization', `Bearer ${token}`);
  } else {
    config.headers.Authorization = `Bearer ${token}`;
  }
};

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken && !shouldSkipAuthRefresh(config.url)) {
    setAuthorizationHeader(config, inMemoryAccessToken);
  }
  return config;
});

/**
 * Single-flight refresh call shared by concurrent 401 interceptors and initial
 * StrictMode session bootstrap so rotating refresh cookies are never replayed.
 */
export const refreshSession = () => {
  if (!activeRefreshPromise) {
    activeRefreshPromise = apiClient
      .post('/auth/refresh')
      .then((response) => {
        const { accessToken, user } = response.data;
        setAccessToken(accessToken);
        sessionCallbacks.onTokenRefreshed?.({ accessToken, user });
        return { accessToken, user };
      })
      .catch((error) => {
        clearAccessToken();
        sessionCallbacks.onRefreshFailed?.(error);
        throw error;
      })
      .finally(() => {
        activeRefreshPromise = null;
      });
  }

  return activeRefreshPromise;
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;

    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      shouldSkipAuthRefresh(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    const { accessToken } = await refreshSession();
    setAuthorizationHeader(originalRequest, accessToken);
    return apiClient(originalRequest);
  }
);

