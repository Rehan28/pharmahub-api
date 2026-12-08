import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

export const DEFAULT_PORT = 3000;

/** Thrown when environment variables are missing or invalid. One message per problem. */
export class ConfigError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(issues.join('; '));
    this.name = 'ConfigError';
    this.issues = issues;
  }
}

/**
 * A variable set to "" in .env means "not set", so defaults and "is required" apply.
 * Exported so prisma/seed-config.ts treats its variables the same way.
 */
export const emptyAsMissing = (value: unknown): unknown => (value === '' ? undefined : value);

function isPostgresUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const hasDatabaseName = url.pathname.length > 1;
    return (
      (url.protocol === 'postgresql:' || url.protocol === 'postgres:') &&
      url.hostname !== '' &&
      hasDatabaseName
    );
  } catch {
    return false;
  }
}

const envSchema = z
  .object({
    NODE_ENV: z.preprocess(
      emptyAsMissing,
      z
        .enum(['development', 'test', 'production'], {
          error: 'NODE_ENV must be one of development, test or production',
        })
        .default('development'),
    ),

    PORT: z.preprocess(
      emptyAsMissing,
      z
        .string()
        .optional()
        .transform((raw, ctx) => {
          if (raw === undefined) {
            return DEFAULT_PORT;
          }
          // Digits only: Number() alone would also accept "0x1F90", "3e3", " 3000 " and "+3000".
          const port = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
          if (!Number.isInteger(port) || port < 1 || port > 65535) {
            ctx.addIssue({
              code: 'custom',
              message: `PORT must be an integer between 1 and 65535, got "${raw}"`,
            });
            return z.NEVER;
          }
          return port;
        }),
    ),

    // Error messages never repeat the value: a connection string contains the database password.
    DATABASE_URL: z.preprocess(
      emptyAsMissing,
      z
        .string({ error: 'DATABASE_URL is required. Copy .env.example to .env and set it.' })
        .refine(isPostgresUrl, {
          error:
            'DATABASE_URL must be a PostgreSQL connection string like postgresql://user:password@localhost:5432/pharmahub',
        }),
    ),
  })
  .transform((env) => ({
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
  }));

export type Env = z.infer<typeof envSchema>;

/**
 * Validates environment variables and returns typed config. Pure: takes `env` as a
 * parameter so tests can pass their own values instead of changing `process.env`.
 */
export function parseEnv(env: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    throw new ConfigError(result.error.issues.map((issue) => issue.message));
  }
  return result.data;
}

/**
 * Loads `.env` (if present) into `process.env`, then validates it. Variables already set
 * in the real environment win over `.env`, so CI and Docker can override them.
 */
export function loadEnv(): Env {
  loadDotenv({ quiet: true });
  return parseEnv(process.env);
}
