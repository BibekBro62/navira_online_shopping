import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';

async function startServer() {
  await connectDB();

  const server = app.listen(env.PORT, () => {
    console.log(
      `API listening on http://localhost:${env.PORT}/api/v1 (NODE_ENV=${env.NODE_ENV})`,
    );
  });

  let shuttingDown = false;
  const shutdown = (signal) => async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} received — shutting down gracefully…`);

    const forceExit = setTimeout(() => {
      console.error('Graceful shutdown timed out — forcing exit');
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    server.close(async () => {
      await disconnectDB().catch(() => {});
      console.log('Server closed');
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown('SIGINT'));
  process.on('SIGTERM', shutdown('SIGTERM'));

  process.on('unhandledRejection', (err) => {
    console.error('Unhandled rejection detected:', err);
    shutdown('unhandledRejection')().catch(() => process.exit(1));
    setTimeout(() => process.exit(1), 5_000).unref();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
