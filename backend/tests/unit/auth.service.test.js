import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import { ROLES } from '../../src/constants/roles.js';
import { ConflictError, UnauthorizedError } from '../../src/errors/AppError.js';
import { createAuthService, toSafeUser } from '../../src/services/auth.service.js';
import { hashToken, verifyAccessToken, verifyRefreshToken } from '../../src/utils/jwt.js';

const testEnv = {
  JWT_ACCESS_SECRET: 'a'.repeat(64),
  JWT_REFRESH_SECRET: 'b'.repeat(64),
  ACCESS_TOKEN_EXPIRES_IN: '15m',
  REFRESH_TOKEN_TTL_DAYS: 7,
};

const createMockAuthRepository = () => ({
  findUserByEmail: vi.fn().mockResolvedValue(null),
  findUserById: vi.fn().mockResolvedValue(null),
  createUser: vi.fn(async (data) => ({
    _id: '507f1f77bcf86cd799439011',
    ...data,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  })),
  createRefreshToken: vi.fn(async (data) => ({
    _id: '507f1f77bcf86cd799439012',
    ...data,
  })),
});

describe('toSafeUser DTO serializer', () => {
  it('strips passwordHash and Mongoose internals while mapping id', () => {
    const dto = toSafeUser({
      _id: 'user-id-1',
      name: 'Alice',
      email: 'alice@example.com',
      role: ROLES.USER,
      passwordHash: '$2b$10$secret',
      __v: 0,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    expect(dto).toEqual({
      id: 'user-id-1',
      name: 'Alice',
      email: 'alice@example.com',
      role: ROLES.USER,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    expect(dto).not.toHaveProperty('passwordHash');
    expect(dto).not.toHaveProperty('__v');
  });
});

describe('AuthService.register', () => {
  it('hashes password, forces role to user, persists hashed refresh token, and returns safe DTO', async () => {
    const authRepository = createMockAuthRepository();
    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    const result = await authService.register({
      name: '  Alice Walker  ',
      email: '  Alice@Example.com ',
      password: 'Password123!',
      role: ROLES.ADMIN,
    });

    expect(authRepository.findUserByEmail).toHaveBeenCalledWith('alice@example.com');

    const createdUserArg = authRepository.createUser.mock.calls[0][0];
    expect(createdUserArg.name).toBe('Alice Walker');
    expect(createdUserArg.email).toBe('alice@example.com');
    expect(createdUserArg.role).toBe(ROLES.USER);
    expect(createdUserArg.passwordHash).not.toBe('Password123!');
    expect(await bcrypt.compare('Password123!', createdUserArg.passwordHash)).toBe(true);

    const refreshRecordArg = authRepository.createRefreshToken.mock.calls[0][0];
    expect(refreshRecordArg.user).toBe('507f1f77bcf86cd799439011');
    expect(refreshRecordArg.tokenHash).toBe(hashToken(result.refreshToken));
    expect(refreshRecordArg.tokenHash).not.toBe(result.refreshToken);
    expect(refreshRecordArg.familyId).toEqual(expect.any(String));
    expect(refreshRecordArg.expiresAt).toBeInstanceOf(Date);

    expect(result.user).toEqual({
      id: '507f1f77bcf86cd799439011',
      name: 'Alice Walker',
      email: 'alice@example.com',
      role: ROLES.USER,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    expect(result.user).not.toHaveProperty('passwordHash');

    const accessClaims = verifyAccessToken(result.accessToken, { secret: testEnv.JWT_ACCESS_SECRET });
    const refreshClaims = verifyRefreshToken(result.refreshToken, {
      secret: testEnv.JWT_REFRESH_SECRET,
    });
    expect(accessClaims.sub).toBe('507f1f77bcf86cd799439011');
    expect(accessClaims.role).toBe(ROLES.USER);
    expect(refreshClaims.familyId).toBe(refreshRecordArg.familyId);
  });

  it('rejects duplicate normalized email with ConflictError before hashing or writing', async () => {
    const authRepository = createMockAuthRepository();
    authRepository.findUserByEmail.mockResolvedValue({
      _id: 'existing-id',
      email: 'alice@example.com',
    });
    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    await expect(
      authService.register({
        name: 'Alice',
        email: 'ALICE@example.com',
        password: 'Password123!',
      })
    ).rejects.toBeInstanceOf(ConflictError);

    expect(authRepository.createUser).not.toHaveBeenCalled();
    expect(authRepository.createRefreshToken).not.toHaveBeenCalled();
  });

  it('maps concurrent Mongo duplicate key (11000) errors during createUser to ConflictError', async () => {
    const authRepository = createMockAuthRepository();
    const dupErr = new Error('E11000 duplicate key');
    dupErr.code = 11000;
    authRepository.createUser.mockRejectedValue(dupErr);

    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    await expect(
      authService.register({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      })
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('AuthService.login', () => {
  it('selects passwordHash, verifies password, persists hashed refresh token, and returns safe DTO', async () => {
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const authRepository = createMockAuthRepository();
    authRepository.findUserByEmail.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      name: 'Alice Walker',
      email: 'alice@example.com',
      role: ROLES.ADMIN,
      passwordHash,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    const result = await authService.login({
      email: '  ALICE@Example.com ',
      password: 'Password123!',
    });

    expect(authRepository.findUserByEmail).toHaveBeenCalledWith('alice@example.com', {
      includePassword: true,
    });
    expect(authRepository.createRefreshToken).toHaveBeenCalledTimes(1);
    expect(result.user).toEqual({
      id: '507f1f77bcf86cd799439011',
      name: 'Alice Walker',
      email: 'alice@example.com',
      role: ROLES.ADMIN,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    expect(result.user).not.toHaveProperty('passwordHash');

    const accessClaims = verifyAccessToken(result.accessToken, {
      secret: testEnv.JWT_ACCESS_SECRET,
    });
    expect(accessClaims.sub).toBe('507f1f77bcf86cd799439011');
    expect(accessClaims.role).toBe(ROLES.ADMIN);
  });

  it('throws generic UnauthorizedError ("Invalid credentials") when email does not exist', async () => {
    const authRepository = createMockAuthRepository();
    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    await expect(
      authService.login({ email: 'nobody@example.com', password: 'Password123!' })
    ).rejects.toMatchObject({
      statusCode: 401,
      message: 'Invalid credentials',
    });
    expect(authRepository.createRefreshToken).not.toHaveBeenCalled();
  });

  it('throws generic UnauthorizedError ("Invalid credentials") when password does not match', async () => {
    const passwordHash = await bcrypt.hash('CorrectPassword123!', 10);
    const authRepository = createMockAuthRepository();
    authRepository.findUserByEmail.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      name: 'Alice',
      email: 'alice@example.com',
      role: ROLES.USER,
      passwordHash,
    });

    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    await expect(
      authService.login({ email: 'alice@example.com', password: 'WrongPassword!' })
    ).rejects.toMatchObject({
      statusCode: 401,
      message: 'Invalid credentials',
    });
    expect(authRepository.createRefreshToken).not.toHaveBeenCalled();
  });
});

describe('AuthService.getMe', () => {
  it('returns safe user DTO for an existing user id', async () => {
    const authRepository = createMockAuthRepository();
    authRepository.findUserById.mockResolvedValue({
      _id: 'user-1',
      name: 'Alice',
      email: 'alice@example.com',
      role: ROLES.USER,
      passwordHash: '$2b$10$hidden',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    const user = await authService.getMe('user-1');

    expect(authRepository.findUserById).toHaveBeenCalledWith('user-1');
    expect(user).toEqual({
      id: 'user-1',
      name: 'Alice',
      email: 'alice@example.com',
      role: ROLES.USER,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    expect(user).not.toHaveProperty('passwordHash');
  });

  it('throws UnauthorizedError when user no longer exists', async () => {
    const authRepository = createMockAuthRepository();
    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    await expect(authService.getMe('missing-id')).rejects.toBeInstanceOf(UnauthorizedError);
  });
});

