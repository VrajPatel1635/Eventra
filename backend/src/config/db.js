import mongoose from 'mongoose';

export const connectDatabase = async (uri, options = {}) => {
  if (!uri || typeof uri !== 'string') {
    throw new Error('Database connection URI is required');
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    ...options,
  });

  return mongoose.connection;
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

export const getDatabaseHealth = async () => {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { connected: false, status: 'disconnected' };
  }

  try {
    await mongoose.connection.db.admin().ping();
    return { connected: true, status: 'connected' };
  } catch {
    return { connected: false, status: 'disconnected' };
  }
};

