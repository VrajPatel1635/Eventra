import { ROLES } from '../constants/roles.js';
import { RefreshToken } from '../models/refreshToken.js';
import { User } from '../models/user.js';

export const findUserByEmail = (email, { includePassword = false } = {}) => {
  const normalizedEmail = email.trim().toLowerCase();
  const query = User.findOne({ email: normalizedEmail });
  return includePassword ? query.select('+passwordHash') : query;
};

export const findUserById = (id) => User.findById(id);

export const createUser = ({ name, email, passwordHash, role = ROLES.USER }) =>
  User.create({
    name,
    email: email.trim().toLowerCase(),
    passwordHash,
    role,
  });

export const createRefreshToken = ({ user, tokenHash, familyId, expiresAt }) =>
  RefreshToken.create({
    user,
    tokenHash,
    familyId,
    expiresAt,
  });

export const findRefreshTokenByHash = (tokenHash) => RefreshToken.findOne({ tokenHash });

export const consumeActiveRefreshToken = (
  tokenId,
  { revokedAt = new Date(), replacedByTokenHash }
) =>
  RefreshToken.findOneAndUpdate(
    { _id: tokenId, revokedAt: null },
    { $set: { revokedAt, replacedByTokenHash } },
    { returnDocument: 'after' }
  );

export const revokeRefreshTokenFamily = (familyId, revokedAt = new Date()) =>
  RefreshToken.updateMany({ familyId, revokedAt: null }, { $set: { revokedAt } });

