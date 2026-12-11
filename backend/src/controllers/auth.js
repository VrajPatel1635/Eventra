import { authService as defaultAuthService } from '../services/auth.service.js';
import {
  attachRefreshCookie,
  clearRefreshCookie,
  getRefreshCookieName,
} from '../utils/cookie.js';

const sendSessionResponse = (res, statusCode, { user, accessToken, refreshToken }) => {
  attachRefreshCookie(res, refreshToken);
  res.status(statusCode).json({ accessToken, user });
};

export const createAuthController = ({ authService = defaultAuthService } = {}) => {
  const register = async (req, res) => {
    const session = await authService.register(req.body);
    sendSessionResponse(res, 201, session);
  };

  const login = async (req, res) => {
    const session = await authService.login(req.body);
    sendSessionResponse(res, 200, session);
  };

  const refresh = async (req, res) => {
    const rawToken = req.cookies?.[getRefreshCookieName()];
    try {
      const session = await authService.refresh(rawToken);
      sendSessionResponse(res, 200, session);
    } catch (err) {
      clearRefreshCookie(res);
      throw err;
    }
  };

  const logout = async (req, res) => {
    const rawToken = req.cookies?.[getRefreshCookieName()];
    await authService.logout(rawToken);
    clearRefreshCookie(res);
    res.status(200).json({ message: 'Logged out successfully' });
  };

  const me = async (req, res) => {
    const user = await authService.getMe(req.user.id);
    res.status(200).json({ user });
  };

  return {
    register,
    login,
    refresh,
    logout,
    me,
  };
};

export const authController = createAuthController();
