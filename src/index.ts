import { createApp } from './app.js';
import { readPort } from './config.js';

function loadPort(): number {
  try {
    return readPort();
  } catch (error) {
    // A bad .env value is a user mistake, not a crash: print one clear line, no stack trace.
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Invalid configuration: ${message}`);
    process.exit(1);
  }
}

const port = loadPort();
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
