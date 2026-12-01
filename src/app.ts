import express from 'express';
import type { Express } from 'express';

/**
 * Builds the Express app without starting a server, so tests can import it
 * directly. Real routes and middleware arrive with PHARM-104.
 */
export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  return app;
}
