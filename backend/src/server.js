import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { getDatabaseUri, loadEnv } from './config/env.js';

const startServer = async () => {
  const env = loadEnv();
  await connectDatabase(getDatabaseUri(env));

  const app = createApp({ clientUrl: env.CLIENT_URL });
  const server = app.listen(env.PORT, () => {
    console.log(`Eventra API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;

    console.log(`Received ${signal}. Shutting down gracefully...`);

    const forceExitTimer = setTimeout(() => {
      console.error('Forced shutdown after timeout.');
      process.exit(1);
    }, 5000);
    forceExitTimer.unref();

    server.close(async (closeError) => {
      clearTimeout(forceExitTimer);
      try {
        await disconnectDatabase();
        process.exit(closeError ? 1 : 0);
      } catch (err) {
        console.error('Error disconnecting database during shutdown:', err.message);
        process.exit(1);
      }
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

startServer().catch(async (err) => {
  console.error('Failed to start server:', err.message);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});

