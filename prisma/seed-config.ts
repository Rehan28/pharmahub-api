import { z } from 'zod';

import { ConfigError } from '../src/config/env.js';
import type { Env } from '../src/config/env.js';
import { MAX_PASSWORD_BYTES, passwordByteLength } from '../src/lib/password.js';

export const MIN_SEED_PASSWORD_LENGTH = 12;
export const DEFAULT_SUPER_ADMIN_NAME = 'Super Admin';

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
      }),
  ),
  SEED_SUPER_ADMIN_NAME: z.preprocess(
    emptyAsMissing,
    z.string().trim().min(1).default(DEFAULT_SUPER_ADMIN_NAME),
  ),
});

export interface SeedConfig {
  email: string;
  password: string;
  name: string;
}

/**
 * Validates the seed's variables. Pure (no database, no process.env) so it can be unit
 * tested. Refuses production: the seed creates a known admin account for local work only.
 */
export function parseSeedEnv(env: NodeJS.ProcessEnv, nodeEnv: Env['nodeEnv']): SeedConfig {
  if (nodeEnv === 'production') {
    throw new ConfigError([
      'The seed only runs in development or test (NODE_ENV is production). Create production admins another way.',
    ]);
  }
  const result = seedSchema.safeParse(env);
  if (!result.success) {
    throw new ConfigError(result.error.issues.map((issue) => issue.message));
  }
  return {
    email: result.data.SEED_SUPER_ADMIN_EMAIL,
    password: result.data.SEED_SUPER_ADMIN_PASSWORD,
    name: result.data.SEED_SUPER_ADMIN_NAME,
  };
}
