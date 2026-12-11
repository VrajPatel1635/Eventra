import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { getDatabaseUri, loadEnv } from '../config/env.js';
import { ROLES } from '../constants/roles.js';
import * as defaultAuthRepository from '../repositories/auth.repository.js';
import { hashPassword, toSafeUser } from '../services/auth.service.js';

const REQUIRED_ADMIN_ENV_KEYS = ['ADMIN_NAME', 'ADMIN_EMAIL', 'ADMIN_PASSWORD'];

export const seedAdmin = async ({ env = loadEnv(), authRepository = defaultAuthRepository } = {}) => {
  for (const key of REQUIRED_ADMIN_ENV_KEYS) {
    if (!env?.[key] || typeof env[key] !== 'string' || !env[key].trim()) {
      throw new Error(`${key} must be configured to seed admin`);
    }
  }

  const normalizedEmail = env.ADMIN_EMAIL.trim().toLowerCase();
  const existing = await authRepository.findUserByEmail(normalizedEmail);

  if (existing) {
    if (existing.role !== ROLES.ADMIN) {
      throw new Error('A non-admin user already exists with ADMIN_EMAIL');
    }
    return { action: 'unchanged', user: toSafeUser(existing) };
  }

  const passwordHash = await hashPassword(env.ADMIN_PASSWORD);
  const created = await authRepository.createUser({
    name: env.ADMIN_NAME.trim(),
    email: normalizedEmail,
    passwordHash,
    role: ROLES.ADMIN,
  });

  return { action: 'created', user: toSafeUser(created) };
};

const isDirectExecution = () =>
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution()) {
  (async () => {
    try {
      const env = loadEnv();
      await connectDatabase(getDatabaseUri(env));
      const result = await seedAdmin({ env });
      console.log(`Admin user ${result.action}: ${result.user.email}`);
    } catch (err) {
      console.error('Failed to seed admin:', err.message);
      process.exitCode = 1;
    } finally {
      await disconnectDatabase().catch(() => {});
    }
  })();
}

