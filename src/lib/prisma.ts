import { PrismaPg } from '@prisma/adapter-pg';

import { loadEnv } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';

let prisma: PrismaClient | undefined;

/**
 * The app's single PrismaClient. Each client owns a connection pool, so creating one
 * per request would quickly use up Postgres connections. Created on first use (not at
 * import time) so a bad DATABASE_URL is reported by startup's clear config error.
 */
export function getPrisma(): PrismaClient {
  prisma ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString: loadEnv().databaseUrl }),
  });
  return prisma;
}

/** Closes the pool on shutdown so Postgres isn't left with open connections. */
export async function disconnectPrisma(): Promise<void> {
  if (prisma !== undefined) {
    const client = prisma;
    prisma = undefined;
    await client.$disconnect();
  }
}

/** "localhost:5433/pharmahub": where DATABASE_URL points, without the user or password. */
export function describeDatabaseTarget(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  return `${url.hostname}:${url.port || '5432'}${url.pathname}`;
}

/**
 * Turns a failed connection into one readable sentence. Prisma wraps driver errors in
 * a long multi-line message; the useful part is the driver's own text after "Message:".
 */
export function connectionErrorReason(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const driverMessage = /Message: `([^`]*)`/.exec(message)?.[1];
  return driverMessage ?? message.trim().split(/\r?\n/).at(-1) ?? 'unknown error';
}

/** Fails fast at startup: runs `SELECT 1` so a wrong or stopped database is caught now, not on the first request. */
export async function checkDatabaseConnection(): Promise<void> {
  await getPrisma().$queryRaw`SELECT 1`;
}
