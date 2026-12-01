import { createApp } from './app.js';

const DEFAULT_PORT = 3000;

function readPort(): number {
  const raw = process.env.PORT;
  if (raw === undefined || raw === '') {
    return DEFAULT_PORT;
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be an integer between 1 and 65535, got "${raw}"`);
  }
  return port;
}

const port = readPort();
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
