import { createApp } from './app.js';
import { readPort } from './config.js';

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
