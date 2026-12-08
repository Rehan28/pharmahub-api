import { z } from 'zod';

import { ConfigError } from '../src/config/env.js';
import type { Env } from '../src/config/env.js';
import { MAX_PASSWORD_BYTES, passwordByteLength } from '../src/lib/password.js';

export const MIN_SEED_PASSWORD_LENGTH = 12;
export const DEFAULT_SUPER_ADMIN_NAME = 'Super Admin';

/**
 * The password shipped in .env.example. It is public (it's on GitHub), so the seed refuses
 * it: otherwise anyone could sign in as the super admin of a database seeded with it.
 * A test checks this stays equal to the value in .env.example.
 */
export const EXAMPLE_SEED_PASSWORD = 'change-me-local-only';

/** Hosts that mean "this machine". The seed refuses any other host unless SEED_ALLOW_REMOTE=true. */
const LOCAL_DATABASE_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

const emptyAsMissing = (value: unknown): unknown => (value === '' ? undefined : value);

const seedSchema = z.object({
  SEED_SUPER_ADMIN_EMAIL: z.preprocess(
    emptyAsMissing,
    z
      .string({ error: 'SEED_SUPER_ADMIN_EMAIL is required (see .env.example)' })
      .trim()
      .toLowerCase()
      .pipe(z.email({ error: 'SEED_SUPER_ADMIN_EMAIL must be a valid email address' })),
  ),
  // Messages never repeat the password itself.
  SEED_SUPER_ADMIN_PASSWORD: z.preprocess(
    emptyAsMissing,
    z
      .string({ error: 'SEED_SUPER_ADMIN_PASSWORD is required (see .env.example)' })
      .min(MIN_SEED_PASSWORD_LENGTH, {
        error: `SEED_SUPER_ADMIN_PASSWORD must be at least ${String(MIN_SEED_PASSWORD_LENGTH)} characters`,
      })
      .refine((password) => passwordByteLength(password) <= MAX_PASSWORD_BYTES, {
        error: `SEED_SUPER_ADMIN_PASSWORD must be at most ${String(MAX_PASSWORD_BYTES)} bytes (bcrypt ignores the rest)`,
      })
      .refine((password) => password !== EXAMPLE_SEED_PASSWORD, {
        error:
          'SEED_SUPER_ADMIN_PASSWORD is still the public example value from .env.example. Set your own in .env.',
      }),
  ),
  SEED_SUPER_ADMIN_NAME: z.preprocess(
    emptyAsMissing,
    z.string().trim().min(1).default(DEFAULT_SUPER_ADMIN_NAME),
  ),
  SEED_ALLOW_REMOTE: z.preprocess(
    emptyAsMissing,
    z
      .enum(['true', 'false'], { error: 'SEED_ALLOW_REMOTE must be true or false' })
      .default('false'),
  ),
});

export interface SeedConfig {
  email: string;
  password: string;
  name: string;
}

/**
 * True when DATABASE_URL points at this machine. Lowercased by hand: URL only does that
 * for web schemes like http:, not postgres:, and host names are case-insensitive.
 */
export function isLocalDatabase(databaseUrl: string): boolean {
  return LOCAL_DATABASE_HOSTS.has(new URL(databaseUrl).hostname.toLowerCase());
}

/**
 * Validates the seed's variables. Pure (no database, no process.env) so it can be unit
 * tested. The seed creates an admin from values in a file, so it refuses:
 * - NODE_ENV=production;
 * - a database that isn't on this machine, unless SEED_ALLOW_REMOTE=true. This guard
 *   doesn't depend on NODE_ENV, which defaults to development when it isn't set.
 */
export function parseSeedEnv(
  env: NodeJS.ProcessEnv,
  config: Pick<Env, 'nodeEnv' | 'databaseUrl'>,
): SeedConfig {
  if (config.nodeEnv === 'production') {
    throw new ConfigError([
      'The seed only runs in development or test (NODE_ENV is production). Create production admins another way.',
    ]);
  }
  const result = seedSchema.safeParse(env);
  if (!result.success) {
    throw new ConfigError(result.error.issues.map((issue) => issue.message));
  }
  if (result.data.SEED_ALLOW_REMOTE === 'false' && !isLocalDatabase(config.databaseUrl)) {
    // The host isn't secret (no user or password), and naming it shows which database was meant.
    const host = new URL(config.databaseUrl).hostname;
    throw new ConfigError([
      `The seed only runs against a database on this machine, but DATABASE_URL points to ${host}. ` +
        'Set SEED_ALLOW_REMOTE=true if you really mean to seed it.',
    ]);
  }
  return {
    email: result.data.SEED_SUPER_ADMIN_EMAIL,
    password: result.data.SEED_SUPER_ADMIN_PASSWORD,
    name: result.data.SEED_SUPER_ADMIN_NAME,
  };
}
