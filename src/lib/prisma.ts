import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../generated/prisma/client.js';

/**
 * How long to wait for Postgres to accept a connection. pg's default is 0 (wait forever),
 * so an unreachable host would hang until the OS gives up: about 20 s on Windows and
 * around 2 minutes on Linux. Fail fast instead.
 */
export const DB_CONNECT_TIMEOUT_MS = 5_000;

let prisma: PrismaClient | undefined;

/**
 * Creates the app's single PrismaClient. Call it once at startup with the validated
 * config (src/index.ts, prisma/seed.ts); this module never reads env itself, so config
 * is read and validated in one place (src/config/env.ts). Each client owns a connection
 * pool, so creating one per request would quickly use up Postgres connections.
 */
export function initPrisma(databaseUrl: string): PrismaClient {
  prisma ??= new PrismaClient({
    adapter: new PrismaPg({
      connectionString: databaseUrl,
      connectionTimeoutMillis: DB_CONNECT_TIMEOUT_MS,
    }),
  });
  return prisma;
}

/** The client created by initPrisma(). Throws if startup hasn't called initPrisma() yet. */
export function getPrisma(): PrismaClient {
  if (prisma === undefined) {
    throw new Error('getPrisma() was called before initPrisma(databaseUrl); call it at startup');
  }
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

/** Network errors that reach us unwrapped, e.g. when `localhost` resolves to both ::1 and 127.0.0.1. */
const NETWORK_ERROR_REASONS: Partial<Record<string, string>> = {
  ECONNREFUSED: 'connection refused (nothing is listening on that host and port)',
  ETIMEDOUT: 'connection timed out',
  ENOTFOUND: 'host not found',
  EHOSTUNREACH: 'host unreachable',
  ECONNRESET: 'connection reset by the server',
};

/** The part of Prisma's `meta.driverAdapterError.cause` we read. Every field may be missing. */
interface DriverAdapterCause {
  kind?: unknown;
  originalMessage?: unknown;
  host?: unknown;
  port?: unknown;
}

function driverAdapterCause(meta: unknown): DriverAdapterCause | undefined {
  if (typeof meta !== 'object' || meta === null || !('driverAdapterError' in meta)) {
    return undefined;
  }
  const adapterError = meta.driverAdapterError;
  if (typeof adapterError !== 'object' || adapterError === null || !('cause' in adapterError)) {
    return undefined;
  }
  const cause = adapterError.cause;
  // Any object fits: every field of DriverAdapterCause is optional and `unknown`.
  return typeof cause === 'object' && cause !== null ? cause : undefined;
}

/** Prisma's first line, "Invalid `prisma.$queryRaw()` invocation:", says nothing about the cause. */
const PRISMA_HEADER = /^Invalid `[^`]*` invocation:?$/;

/**
 * Turns a failed connection into one readable reason. Reads the error's structured fields
 * (network `code`, Prisma's driver-adapter `meta`) rather than parsing Prisma's wording,
 * which changes between versions. Never includes the password: none of these fields hold it.
 */
export function connectionErrorReason(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const { code, meta } = error as Error & { code?: unknown; meta?: unknown };

  const networkReason = typeof code === 'string' ? NETWORK_ERROR_REASONS[code] : undefined;
  if (networkReason !== undefined) {
    return networkReason;
  }

  const cause = driverAdapterCause(meta);
  if (typeof cause?.originalMessage === 'string') {
    return cause.originalMessage; // Postgres's own text, e.g. "password authentication failed for user …"
  }
  if (cause?.kind === 'DatabaseNotReachable') {
    const host = typeof cause.host === 'string' ? cause.host : undefined;
    const port = typeof cause.port === 'number' ? `:${String(cause.port)}` : '';
    return host === undefined
      ? "can't reach database server"
      : `can't reach database server at ${host}${port}`;
  }
  if (typeof cause?.kind === 'string') {
    return cause.kind;
  }

  const lastUsefulLine = error.message
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !PRISMA_HEADER.test(line))
    .at(-1);
  return lastUsefulLine ?? (typeof code === 'string' ? `unknown error (${code})` : 'unknown error');
}

/** Fails fast at startup: runs `SELECT 1` so a wrong or stopped database is caught now, not on the first request. */
export async function checkDatabaseConnection(): Promise<void> {
  await getPrisma().$queryRaw`SELECT 1`;
}
