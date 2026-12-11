import { authService as defaultAuthService } from '../services/auth.service.js';
import { attachRefreshCookie } from '../utils/cookie.js';

export const createAuthController = ({ authService = defaultAuthService } = {}) => {
  const register = async (req, res) => {
    const { user, accessToken, refreshToken } = await authService.register(req.body);
    attachRefreshCookie(res, refreshToken);
    res.status(201).json({ accessToken, user });
  };

  return {
    register,
  };
};

export const authController = createAuthController();

