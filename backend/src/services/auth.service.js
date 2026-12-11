import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { getEnv } from '../config/env.js';
import { ROLES } from '../constants/roles.js';
import { ConflictError, UnauthorizedError } from '../errors/AppError.js';
import * as defaultAuthRepository from '../repositories/auth.repository.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';

const BCRYPT_SALT_ROUNDS = 10;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const hashPassword = (password) => bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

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
  const buildSessionTokens = (user, familyId = crypto.randomUUID()) => {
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

    return {
      accessToken,
      refreshToken,
      tokenHash: hashToken(refreshToken),
      familyId,
      expiresAt: new Date(Date.now() + config.REFRESH_TOKEN_TTL_DAYS * MS_PER_DAY),
    };
  };

  const persistAndFormatSession = async (user, tokens) => {
    await authRepository.createRefreshToken({
      user: user._id ?? user.id,
      tokenHash: tokens.tokenHash,
      familyId: tokens.familyId,
      expiresAt: tokens.expiresAt,
    });

    return {
      user: toSafeUser(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  };

  const issueSessionTokens = async (user, familyId = crypto.randomUUID()) =>
    persistAndFormatSession(user, buildSessionTokens(user, familyId));

  const register = async ({ name, email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await authRepository.findUserByEmail(normalizedEmail);

    if (existingUser) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await hashPassword(password);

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

  const refresh = async (rawRefreshToken) => {
    if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
      throw new UnauthorizedError('Refresh token is required');
    }

    const config = getConfig();
    verifyRefreshToken(rawRefreshToken, { secret: config.JWT_REFRESH_SECRET });

    const tokenHash = hashToken(rawRefreshToken);
    const existingToken = await authRepository.findRefreshTokenByHash(tokenHash);
    if (!existingToken) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    // Reuse detection: any replay of an already-revoked token compromises the whole family.
    if (existingToken.revokedAt) {
      await authRepository.revokeRefreshTokenFamily(existingToken.familyId);
      throw new UnauthorizedError('Refresh token reuse detected');
    }

    if (existingToken.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const user = await authRepository.findUserById(existingToken.user);
    if (!user) {
      await authRepository.revokeRefreshTokenFamily(existingToken.familyId);
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const nextTokens = buildSessionTokens(user, existingToken.familyId);
    const consumed = await authRepository.consumeActiveRefreshToken(existingToken._id, {
      revokedAt: new Date(),
      replacedByTokenHash: nextTokens.tokenHash,
    });

    if (!consumed) {
      await authRepository.revokeRefreshTokenFamily(existingToken.familyId);
      throw new UnauthorizedError('Refresh token reuse detected');
    }

    return persistAndFormatSession(user, nextTokens);
  };

  const logout = async (rawRefreshToken) => {
    if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
      return;
    }

    const config = getConfig();
    try {
      const decoded = verifyRefreshToken(rawRefreshToken, { secret: config.JWT_REFRESH_SECRET });
      await authRepository.revokeRefreshTokenFamily(decoded.familyId);
      return;
    } catch {
      const storedToken = await authRepository.findRefreshTokenByHash(hashToken(rawRefreshToken));
      if (storedToken?.familyId) {
        await authRepository.revokeRefreshTokenFamily(storedToken.familyId);
      }
    }
  };

  return {
    register,
    login,
    getMe,
    refresh,
    logout,
  };
};

export const authService = createAuthService();

