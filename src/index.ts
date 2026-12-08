import { createApp } from './app.js';
import { ConfigError, loadEnv } from './config/env.js';
import type { Env } from './config/env.js';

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

const { port } = loadConfig();

const server = createApp().listen(port);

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

function shutdown(signal: NodeJS.Signals): void {
  console.info(`${signal} received, shutting down`);
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
