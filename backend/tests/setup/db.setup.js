import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../../src/config/db.js';
import { loadEnv } from '../../src/config/env.js';

const extractDatabaseName = (uri) => {
  const withoutProtocol = uri.replace(/^mongodb(\+srv)?:\/\//, '');
  const slashIndex = withoutProtocol.indexOf('/');
  if (slashIndex === -1) return '';
  return withoutProtocol.slice(slashIndex + 1).split('?')[0];
};

export const assertSafeTestDatabase = () => {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error(`Refusing to run test DB setup outside NODE_ENV=test (got "${process.env.NODE_ENV}")`);
  }

  const env = loadEnv();
  const testUri = env.MONGO_DATABASE_URL_TEST;

  if (!testUri) {
    throw new Error('MONGO_DATABASE_URL_TEST must be defined for integration tests');
  }

  if (env.MONGO_DATABASE_URL_DEV && testUri === env.MONGO_DATABASE_URL_DEV) {
    throw new Error('Safety lock: MONGO_DATABASE_URL_TEST must not equal MONGO_DATABASE_URL_DEV');
  }

  const dbName = extractDatabaseName(testUri);
  if (!dbName || dbName === 'eventra_dev') {
    throw new Error(`Safety lock: refusing to connect test runner to database "${dbName || 'default'}"`);
  }

  return { env, testUri, dbName };
};

export const connectTestDatabase = async () => {
  const { testUri } = assertSafeTestDatabase();
  return connectDatabase(testUri);
};

export const clearTestDatabase = async () => {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Safety lock: clearTestDatabase is only allowed when NODE_ENV === "test"');
  }

  if (mongoose.connection.readyState !== 1) return;

  if (!mongoose.connection.name || mongoose.connection.name === 'eventra_dev') {
    throw new Error(`Safety lock: refusing to clear database "${mongoose.connection.name}"`);
  }

  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
};

export const disconnectTestDatabase = async () => {
  await disconnectDatabase();
};

