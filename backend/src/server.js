import { createApp } from './app.js';
import { closePool, verifyConnection } from './config/database.js';
import { config } from './config/env.js';

const app = createApp();
let server;

async function start() {
  try {
    const info = await verifyConnection();
    console.log(
      `[busgo-api] Connected to MySQL ${info.version} (database: ${info.db})`
    );
  } catch (error) {
    console.error(
      '[busgo-api] Could not connect to MySQL. Check backend/.env and make sure the setup SQL has been run.'
    );
    console.error(`[busgo-api] ${error.message}`);
    process.exitCode = 1;
    return;
  }

  server = app.listen(config.port, () => {
    console.log(`[busgo-api] Listening on http://localhost:${config.port}`);
    console.log(`[busgo-api] Allowed origins: ${config.corsOrigin.join(', ')}`);
  });

  server.on('error', (error) => {
    console.error('[busgo-api] Server error:', error.message);
  });
}

async function shutdown(signal) {
  console.log(`[busgo-api] ${signal} received, shutting down...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  try {
    await closePool();
  } catch {
    // Pool was already closed.
  }
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
