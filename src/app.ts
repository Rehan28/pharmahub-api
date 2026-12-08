import express from 'express';
import type { Express } from 'express';

import { connectionErrorReason } from './lib/prisma.js';

/** How long GET /ready waits for the database before answering 503. */
export const READINESS_TIMEOUT_MS = 2_000;

export interface AppDependencies {
  /** Resolves when the database answers, rejects when it can't be reached. Used by GET /ready. */
  checkDatabase: () => Promise<void>;
  /** Overrides READINESS_TIMEOUT_MS (tests use a short one). */
  readinessTimeoutMs?: number;
}

/** Rejects if `promise` hasn't settled within `ms`. The timer never outlives the race. */
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`timed out after ${String(ms)} ms`));
    }, ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Builds the Express app without starting a server, so tests can import it
 * directly and pass fake dependencies. Real routes and middleware arrive with PHARM-104.
 */
export function createApp({
  checkDatabase,
  readinessTimeoutMs = READINESS_TIMEOUT_MS,
}: AppDependencies): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json());

  // Liveness: "is the process alive?" Deliberately touches nothing else, so a short database
  // outage doesn't make the orchestrator restart every instance at once.
  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Readiness: "should this instance get traffic?" Checks the database with a short timeout.
  // The response never says why it failed; the reason goes to the log only.
  app.get('/ready', async (_req, res) => {
    try {
      await withTimeout(checkDatabase(), readinessTimeoutMs);
      res.status(200).json({ status: 'ready' });
    } catch (error) {
      console.warn(`Readiness check failed: ${connectionErrorReason(error)}`);
      res.status(503).json({ status: 'unavailable' });
    }
  });

  return app;
}
