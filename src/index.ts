import { createApp } from './app.js';
import { ConfigError, loadEnv } from './config/env.js';
import type { Env } from './config/env.js';
import {
  checkDatabaseConnection,
  connectionErrorReason,
  describeDatabaseTarget,
  disconnectPrisma,
  initPrisma,
} from './lib/prisma.js';
import { createShutdownHandler } from './shutdown.js';

function loadConfig(): Env {
  try {
    return loadEnv();
  } catch (error) {
    if (error instanceof ConfigError) {
      // A bad .env value is a user mistake, not a crash: one clear line per problem, no stack trace.
      for (const issue of error.issues) {
        console.error(`Invalid configuration: ${issue}`);
      }
      process.exit(1);
    }
    throw error;
  }
}

const { port, databaseUrl } = loadConfig();
initPrisma(databaseUrl);

try {
  await checkDatabaseConnection();
} catch (error) {
  // Never print DATABASE_URL itself: it contains the password.
  console.error(
    `Cannot connect to the database at ${describeDatabaseTarget(databaseUrl)}: ${connectionErrorReason(error)}. ` +
      'Is Postgres running (pnpm db:up) and does DATABASE_URL match .env?',
  );
  await disconnectPrisma();
  process.exit(1);
}

const server = createApp({ checkDatabase: checkDatabaseConnection }).listen(port);

server.on('listening', () => {
  console.info(`pharmahub-api listening on http://localhost:${String(port)}`);
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${String(port)} is already in use. Set PORT in .env to another port.`);
  } else {
    console.error('Server failed to start:', error);
  }
  process.exit(1);
});

const shutdown = createShutdownHandler({
  closeServer: (done) => {
    server.close(() => {
      done();
    });
  },
  disconnect: disconnectPrisma,
  exit: (code) => {
    process.exit(code);
  },
});

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
