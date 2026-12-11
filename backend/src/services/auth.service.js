import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { getEnv } from '../config/env.js';
import { ROLES } from '../constants/roles.js';
import { ConflictError, UnauthorizedError } from '../errors/AppError.js';
import * as defaultAuthRepository from '../repositories/auth.repository.js';
import { hashToken, signAccessToken, signRefreshToken } from '../utils/jwt.js';

const BCRYPT_SALT_ROUNDS = 10;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const toSafeUser = (user) => ({
  id: String(user._id ?? user.id),
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

export const createAuthService = ({
  authRepository = defaultAuthRepository,
  getConfig = getEnv,
} = {}) => {
  const issueSessionTokens = async (user, familyId = crypto.randomUUID()) => {
    const config = getConfig();
    const userId = String(user._id ?? user.id);

    const accessToken = signAccessToken(
      { sub: userId, role: user.role },
      { secret: config.JWT_ACCESS_SECRET, expiresIn: config.ACCESS_TOKEN_EXPIRES_IN }
    );

    const refreshToken = signRefreshToken(
      { sub: userId, familyId },
      { secret: config.JWT_REFRESH_SECRET, expiresIn: `${config.REFRESH_TOKEN_TTL_DAYS}d` }
    );

    const expiresAt = new Date(Date.now() + config.REFRESH_TOKEN_TTL_DAYS * MS_PER_DAY);

    await authRepository.createRefreshToken({
      user: user._id ?? user.id,
      tokenHash: hashToken(refreshToken),
      familyId,
      expiresAt,
    });

    return {
      user: toSafeUser(user),
      accessToken,
      refreshToken,
    };
  };

  const register = async ({ name, email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await authRepository.findUserByEmail(normalizedEmail);

    if (existingUser) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    let createdUser;
    try {
      // Force standard role at the service boundary regardless of caller input.
      createdUser = await authRepository.createUser({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: ROLES.USER,
      });
    } catch (err) {
      if (err?.code === 11000) {
        throw new ConflictError('An account with this email already exists');
      }
      throw err;
    }

    return issueSessionTokens(createdUser);
  };

  const login = async ({ email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await authRepository.findUserByEmail(normalizedEmail, {
      includePassword: true,
    });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedError('Invalid credentials');
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid credentials');
    }

    return issueSessionTokens(user);
  };

  const getMe = async (userId) => {
    const user = await authRepository.findUserById(userId);
    if (!user) {
      throw new UnauthorizedError('Authentication required');
    }
    return toSafeUser(user);
  };

  return {
    register,
    login,
    getMe,
  };
};

export const authService = createAuthService();

