import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import { ROLES } from '../../src/constants/roles.js';
import { seedAdmin } from '../../src/scripts/seedAdmin.js';

const validAdminEnv = {
  ADMIN_NAME: 'System Admin',
  ADMIN_EMAIL: '  ADMIN@Eventra.local ',
  ADMIN_PASSWORD: 'SuperSecureAdminPassword!123',
};

describe('seedAdmin CLI helper', () => {
  it('creates an admin user with hashed password when no user exists', async () => {
    const authRepository = {
      findUserByEmail: vi.fn().mockResolvedValue(null),
      createUser: vi.fn(async (data) => ({
        _id: 'admin-id-1',
        ...data,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      })),
    };

    const result = await seedAdmin({ env: validAdminEnv, authRepository });

    expect(authRepository.findUserByEmail).toHaveBeenCalledWith('admin@eventra.local');
    const createdArg = authRepository.createUser.mock.calls[0][0];
    expect(createdArg.name).toBe('System Admin');
    expect(createdArg.email).toBe('admin@eventra.local');
    expect(createdArg.role).toBe(ROLES.ADMIN);
    expect(await bcrypt.compare(validAdminEnv.ADMIN_PASSWORD, createdArg.passwordHash)).toBe(true);
    expect(result.action).toBe('created');
    expect(result.user.role).toBe(ROLES.ADMIN);
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('is idempotent when the admin account already exists', async () => {
    const authRepository = {
      findUserByEmail: vi.fn().mockResolvedValue({
        _id: 'admin-id-1',
        name: 'System Admin',
        email: 'admin@eventra.local',
        role: ROLES.ADMIN,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      }),
      createUser: vi.fn(),
    };

    const result = await seedAdmin({ env: validAdminEnv, authRepository });

    expect(result.action).toBe('unchanged');
    expect(result.user.id).toBe('admin-id-1');
    expect(authRepository.createUser).not.toHaveBeenCalled();
  });

  it('throws a clear error when ADMIN_* credentials are missing', async () => {
    const authRepository = {
      findUserByEmail: vi.fn(),
      createUser: vi.fn(),
    };

    await expect(
      seedAdmin({
        env: { ADMIN_NAME: 'Admin', ADMIN_EMAIL: 'admin@eventra.local' },
        authRepository,
      })
    ).rejects.toThrow(/ADMIN_PASSWORD/);
  });

  it('refuses to overwrite a non-admin user holding ADMIN_EMAIL', async () => {
    const authRepository = {
      findUserByEmail: vi.fn().mockResolvedValue({
        _id: 'user-id-1',
        email: 'admin@eventra.local',
        role: ROLES.USER,
      }),
      createUser: vi.fn(),
    };

    await expect(seedAdmin({ env: validAdminEnv, authRepository })).rejects.toThrow(
      /non-admin/i
    );
    expect(authRepository.createUser).not.toHaveBeenCalled();
  });
});

