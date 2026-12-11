import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import { ROLES } from '../../src/constants/roles.js';
import { ConflictError, UnauthorizedError } from '../../src/errors/AppError.js';
import { createAuthService, toSafeUser } from '../../src/services/auth.service.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../../src/utils/jwt.js';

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
  findRefreshTokenByHash: vi.fn().mockResolvedValue(null),
  consumeActiveRefreshToken: vi.fn(async (id, update) => ({
    _id: id,
    ...update,
  })),
  revokeRefreshTokenFamily: vi.fn().mockResolvedValue({ modifiedCount: 1 }),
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

describe('AuthService.refresh', () => {
  it('rotates an active refresh token, marks old token replaced, and issues new session tokens', async () => {
    const familyId = 'family-uuid-1';
    const userId = '507f1f77bcf86cd799439011';
    const oldRefreshToken = signRefreshToken(
      { sub: userId, familyId },
      { secret: testEnv.JWT_REFRESH_SECRET, expiresIn: '7d' }
    );
    const oldTokenHash = hashToken(oldRefreshToken);

    const authRepository = createMockAuthRepository();
    authRepository.findRefreshTokenByHash.mockResolvedValue({
      _id: 'token-doc-1',
      user: userId,
      tokenHash: oldTokenHash,
      familyId,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    });
    authRepository.findUserById.mockResolvedValue({
      _id: userId,
      name: 'Alice Walker',
      email: 'alice@example.com',
      role: ROLES.USER,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    const result = await authService.refresh(oldRefreshToken);

    expect(authRepository.findRefreshTokenByHash).toHaveBeenCalledWith(oldTokenHash);
    expect(result.refreshToken).not.toBe(oldRefreshToken);

    const expectedNewHash = hashToken(result.refreshToken);
    expect(authRepository.consumeActiveRefreshToken).toHaveBeenCalledWith('token-doc-1', {
      revokedAt: expect.any(Date),
      replacedByTokenHash: expectedNewHash,
    });
    expect(authRepository.createRefreshToken).toHaveBeenCalledWith({
      user: userId,
      tokenHash: expectedNewHash,
      familyId,
      expiresAt: expect.any(Date),
    });

    const newRefreshClaims = verifyRefreshToken(result.refreshToken, {
      secret: testEnv.JWT_REFRESH_SECRET,
    });
    expect(newRefreshClaims.familyId).toBe(familyId);
    expect(result.user.id).toBe(userId);
    expect(result.accessToken).toEqual(expect.any(String));
  });

  it('detects reuse of an already-revoked token, revokes entire family, and throws UnauthorizedError', async () => {
    const familyId = 'compromised-family';
    const replayedToken = signRefreshToken(
      { sub: 'user-1', familyId },
      { secret: testEnv.JWT_REFRESH_SECRET, expiresIn: '7d' }
    );

    const authRepository = createMockAuthRepository();
    authRepository.findRefreshTokenByHash.mockResolvedValue({
      _id: 'token-doc-old',
      user: 'user-1',
      tokenHash: hashToken(replayedToken),
      familyId,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    await expect(authService.refresh(replayedToken)).rejects.toBeInstanceOf(UnauthorizedError);
    expect(authRepository.revokeRefreshTokenFamily).toHaveBeenCalledWith(familyId);
    expect(authRepository.createRefreshToken).not.toHaveBeenCalled();
  });

  it('detects concurrent rotation race and revokes the entire family', async () => {
    const familyId = 'race-family';
    const token = signRefreshToken(
      { sub: 'user-1', familyId },
      { secret: testEnv.JWT_REFRESH_SECRET, expiresIn: '7d' }
    );

    const authRepository = createMockAuthRepository();
    authRepository.findRefreshTokenByHash.mockResolvedValue({
      _id: 'token-doc-1',
      user: 'user-1',
      tokenHash: hashToken(token),
      familyId,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    });
    authRepository.findUserById.mockResolvedValue({
      _id: 'user-1',
      name: 'Alice',
      email: 'alice@example.com',
      role: ROLES.USER,
    });
    authRepository.consumeActiveRefreshToken.mockResolvedValue(null);

    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    await expect(authService.refresh(token)).rejects.toBeInstanceOf(UnauthorizedError);
    expect(authRepository.revokeRefreshTokenFamily).toHaveBeenCalledWith(familyId);
    expect(authRepository.createRefreshToken).not.toHaveBeenCalled();
  });

  it('rejects missing, tampered, unknown, or expired refresh tokens with UnauthorizedError', async () => {
    const expiredJwt = signRefreshToken(
      { sub: 'user-1', familyId: 'fam-1' },
      { secret: testEnv.JWT_REFRESH_SECRET, expiresIn: '-1s' }
    );
    const validJwtWithExpiredDb = signRefreshToken(
      { sub: 'user-1', familyId: 'fam-2' },
      { secret: testEnv.JWT_REFRESH_SECRET, expiresIn: '7d' }
    );

    const authRepository = createMockAuthRepository();
    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    await expect(authService.refresh(undefined)).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(authService.refresh('tampered.jwt.value')).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(authService.refresh(expiredJwt)).rejects.toBeInstanceOf(UnauthorizedError);

    // Not found in DB
    await expect(authService.refresh(validJwtWithExpiredDb)).rejects.toBeInstanceOf(UnauthorizedError);

    // DB record expired
    authRepository.findRefreshTokenByHash.mockResolvedValueOnce({
      _id: 'expired-db',
      user: 'user-1',
      tokenHash: hashToken(validJwtWithExpiredDb),
      familyId: 'fam-2',
      expiresAt: new Date(Date.now() - 1000),
      revokedAt: null,
    });
    await expect(authService.refresh(validJwtWithExpiredDb)).rejects.toBeInstanceOf(UnauthorizedError);
  });
});

describe('AuthService.logout', () => {
  it('revokes the refresh token family when given a valid refresh token', async () => {
    const token = signRefreshToken(
      { sub: 'user-1', familyId: 'fam-logout-1' },
      { secret: testEnv.JWT_REFRESH_SECRET, expiresIn: '7d' }
    );
    const authRepository = createMockAuthRepository();
    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    await authService.logout(token);

    expect(authRepository.revokeRefreshTokenFamily).toHaveBeenCalledWith('fam-logout-1');
  });

  it('revokes family via DB hash lookup if refresh JWT is expired', async () => {
    const expiredToken = signRefreshToken(
      { sub: 'user-1', familyId: 'fam-expired' },
      { secret: testEnv.JWT_REFRESH_SECRET, expiresIn: '-1s' }
    );
    const authRepository = createMockAuthRepository();
    authRepository.findRefreshTokenByHash.mockResolvedValue({
      familyId: 'fam-expired',
    });
    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    await authService.logout(expiredToken);

    expect(authRepository.findRefreshTokenByHash).toHaveBeenCalledWith(hashToken(expiredToken));
    expect(authRepository.revokeRefreshTokenFamily).toHaveBeenCalledWith('fam-expired');
  });

  it('completes cleanly without throwing when cookie is missing or invalid', async () => {
    const authRepository = createMockAuthRepository();
    const authService = createAuthService({
      authRepository,
      getConfig: () => testEnv,
    });

    await expect(authService.logout(undefined)).resolves.toBeUndefined();
    await expect(authService.logout('corrupt.token')).resolves.toBeUndefined();
    expect(authRepository.revokeRefreshTokenFamily).not.toHaveBeenCalled();
  });
});

