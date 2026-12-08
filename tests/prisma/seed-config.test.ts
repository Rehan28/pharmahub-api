import { readFileSync } from 'node:fs';

import { parse as parseDotenv } from 'dotenv';
import { describe, expect, it } from 'vitest';

import {
  DEFAULT_SUPER_ADMIN_NAME,
  EXAMPLE_SEED_PASSWORD,
  isLocalDatabase,
  parseSeedEnv,
} from '../../prisma/seed-config.js';
import { ConfigError } from '../../src/config/env.js';
import type { Env } from '../../src/config/env.js';

const valid = {
  SEED_SUPER_ADMIN_EMAIL: 'admin@pharmahub.local',
  SEED_SUPER_ADMIN_PASSWORD: 'a-long-local-password',
};

const LOCAL_URL = 'postgresql://pharmahub:secret@localhost:5433/pharmahub';
const REMOTE_URL = 'postgresql://pharmahub:secret@db.staging.internal:5432/pharmahub';

/** App config as the seed gets it from loadEnv(). */
function appConfig(overrides: Partial<Pick<Env, 'nodeEnv' | 'databaseUrl'>> = {}) {
  return { nodeEnv: 'development' as const, databaseUrl: LOCAL_URL, ...overrides };
}

/** Runs parseSeedEnv and returns its error messages (fails the test if it doesn't throw). */
function issuesFor(
  env: Record<string, string | undefined>,
  config: Partial<Pick<Env, 'nodeEnv' | 'databaseUrl'>> = {},
): string[] {
  try {
    parseSeedEnv(env, appConfig(config));
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return (error as ConfigError).issues;
  }
  throw new Error('expected parseSeedEnv to throw');
}

describe('parseSeedEnv', () => {
  it('returns the seed config, with the default name when none is set', () => {
    expect(parseSeedEnv(valid, appConfig())).toEqual({
      email: 'admin@pharmahub.local',
      password: 'a-long-local-password',
      name: DEFAULT_SUPER_ADMIN_NAME,
    });
  });

  it('trims and lowercases the email, so re-seeding with different casing hits the same row', () => {
    const config = parseSeedEnv(
      { ...valid, SEED_SUPER_ADMIN_EMAIL: '  Admin@PharmaHub.LOCAL ' },
      appConfig(),
    );
    expect(config.email).toBe('admin@pharmahub.local');
  });

  it('uses SEED_SUPER_ADMIN_NAME when set', () => {
    expect(
      parseSeedEnv({ ...valid, SEED_SUPER_ADMIN_NAME: 'Rakibul' }, appConfig({ nodeEnv: 'test' }))
        .name,
    ).toBe('Rakibul');
  });

  it.each([undefined, ''])('requires the email (rejects %j)', (value) => {
    expect(issuesFor({ ...valid, SEED_SUPER_ADMIN_EMAIL: value })).toEqual([
      'SEED_SUPER_ADMIN_EMAIL is required (see .env.example)',
    ]);
  });

  it('rejects an invalid email', () => {
    expect(issuesFor({ ...valid, SEED_SUPER_ADMIN_EMAIL: 'not-an-email' })).toEqual([
      'SEED_SUPER_ADMIN_EMAIL must be a valid email address',
    ]);
  });

  it.each([undefined, ''])('requires the password (rejects %j)', (value) => {
    expect(issuesFor({ ...valid, SEED_SUPER_ADMIN_PASSWORD: value })).toEqual([
      'SEED_SUPER_ADMIN_PASSWORD is required (see .env.example)',
    ]);
  });

  it('rejects a password shorter than 12 characters, without echoing it', () => {
    const issues = issuesFor({ ...valid, SEED_SUPER_ADMIN_PASSWORD: 'Short1!' });
    expect(issues).toEqual(['SEED_SUPER_ADMIN_PASSWORD must be at least 12 characters']);
    expect(issues.join(' ')).not.toContain('Short1!');
  });

  it('rejects a password over 72 bytes', () => {
    expect(issuesFor({ ...valid, SEED_SUPER_ADMIN_PASSWORD: 'a'.repeat(73) })).toEqual([
      'SEED_SUPER_ADMIN_PASSWORD must be at most 72 bytes (bcrypt ignores the rest)',
    ]);
  });

  it('refuses to run in production, even with valid values', () => {
    expect(issuesFor(valid, { nodeEnv: 'production' })[0]).toMatch(
      /only runs in development or test/,
    );
  });

  it('reports every problem at once', () => {
    expect(issuesFor({})).toHaveLength(2);
  });

  describe('the public example password (review blocker 2)', () => {
    it('refuses the password from .env.example, without echoing it', () => {
      const issues = issuesFor({ ...valid, SEED_SUPER_ADMIN_PASSWORD: EXAMPLE_SEED_PASSWORD });

      expect(issues).toEqual([
        'SEED_SUPER_ADMIN_PASSWORD is still the public example value from .env.example. Set your own in .env.',
      ]);
      expect(issues.join(' ')).not.toContain(EXAMPLE_SEED_PASSWORD);
    });

    // Ties the constant to the real file: if someone edits the example password in
    // .env.example but not in seed-config.ts, the guard would silently stop working.
    it('matches the value actually shipped in .env.example', () => {
      const example = parseDotenv(readFileSync(new URL('../../.env.example', import.meta.url)));

      expect(example.SEED_SUPER_ADMIN_PASSWORD).toBe(EXAMPLE_SEED_PASSWORD);
    });

    it('refuses .env.example copied unchanged', () => {
      const example = parseDotenv(readFileSync(new URL('../../.env.example', import.meta.url)));

      expect(issuesFor(example)).toEqual([
        'SEED_SUPER_ADMIN_PASSWORD is still the public example value from .env.example. Set your own in .env.',
      ]);
    });
  });

  describe('non-local databases (review blocker 2)', () => {
    it('refuses a remote DATABASE_URL by default, naming the host but not the password', () => {
      const issues = issuesFor(valid, { databaseUrl: REMOTE_URL });

      expect(issues).toEqual([
        'The seed only runs against a database on this machine, but DATABASE_URL points to db.staging.internal. ' +
          'Set SEED_ALLOW_REMOTE=true if you really mean to seed it.',
      ]);
      expect(issues.join(' ')).not.toContain('secret');
    });

    // NODE_ENV defaults to development when unset, so this guard must not rely on it.
    it('refuses a remote database even when NODE_ENV is not production', () => {
      expect(issuesFor(valid, { nodeEnv: 'development', databaseUrl: REMOTE_URL })[0]).toMatch(
        /only runs against a database on this machine/,
      );
    });

    it.each([undefined, '', 'false'])('treats SEED_ALLOW_REMOTE=%j as not allowed', (value) => {
      expect(
        issuesFor({ ...valid, SEED_ALLOW_REMOTE: value }, { databaseUrl: REMOTE_URL }),
      ).toHaveLength(1);
    });

    it('seeds a remote database only with SEED_ALLOW_REMOTE=true', () => {
      const config = parseSeedEnv(
        { ...valid, SEED_ALLOW_REMOTE: 'true' },
        appConfig({ databaseUrl: REMOTE_URL }),
      );
      expect(config.email).toBe('admin@pharmahub.local');
    });

    it('rejects a SEED_ALLOW_REMOTE value that is not true or false', () => {
      expect(issuesFor({ ...valid, SEED_ALLOW_REMOTE: 'yes' })).toEqual([
        'SEED_ALLOW_REMOTE must be true or false',
      ]);
    });

    it('never seeds production, even with SEED_ALLOW_REMOTE=true', () => {
      expect(
        issuesFor(
          { ...valid, SEED_ALLOW_REMOTE: 'true' },
          { nodeEnv: 'production', databaseUrl: REMOTE_URL },
        )[0],
      ).toMatch(/only runs in development or test/);
    });
  });
});

describe('isLocalDatabase', () => {
  it.each([
    'postgresql://u:p@localhost:5432/pharmahub',
    'postgresql://u:p@127.0.0.1:5433/pharmahub',
    'postgresql://u:p@[::1]:5432/pharmahub',
    'postgres://u:p@LOCALHOST/pharmahub',
  ])('treats %s as local', (url) => {
    expect(isLocalDatabase(url)).toBe(true);
  });

  it.each([
    'postgresql://u:p@db.staging.internal:5432/pharmahub',
    'postgresql://u:p@10.0.0.5:5432/pharmahub',
    // Looks local at a glance, but is a different host name.
    'postgresql://u:p@localhost.evil.example:5432/pharmahub',
    'postgresql://u:p@postgres:5432/pharmahub',
  ])('treats %s as remote', (url) => {
    expect(isLocalDatabase(url)).toBe(false);
  });
});
