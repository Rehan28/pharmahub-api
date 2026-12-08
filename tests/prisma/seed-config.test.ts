import { describe, expect, it } from 'vitest';

import { DEFAULT_SUPER_ADMIN_NAME, parseSeedEnv } from '../../prisma/seed-config.js';
import { ConfigError } from '../../src/config/env.js';

const valid = {
  SEED_SUPER_ADMIN_EMAIL: 'admin@pharmahub.local',
  SEED_SUPER_ADMIN_PASSWORD: 'a-long-local-password',
};

/** Runs parseSeedEnv and returns its error messages (fails the test if it doesn't throw). */
function issuesFor(
  env: Record<string, string | undefined>,
  nodeEnv: 'development' | 'test' | 'production' = 'development',
): string[] {
  try {
    parseSeedEnv(env, nodeEnv);
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return (error as ConfigError).issues;
  }
  throw new Error('expected parseSeedEnv to throw');
}

describe('parseSeedEnv', () => {
  it('returns the seed config, with the default name when none is set', () => {
    expect(parseSeedEnv(valid, 'development')).toEqual({
      email: 'admin@pharmahub.local',
      password: 'a-long-local-password',
      name: DEFAULT_SUPER_ADMIN_NAME,
    });
  });

  it('trims and lowercases the email, so re-seeding with different casing hits the same row', () => {
    const config = parseSeedEnv(
      { ...valid, SEED_SUPER_ADMIN_EMAIL: '  Admin@PharmaHub.LOCAL ' },
      'development',
    );
    expect(config.email).toBe('admin@pharmahub.local');
  });

  it('uses SEED_SUPER_ADMIN_NAME when set', () => {
    expect(parseSeedEnv({ ...valid, SEED_SUPER_ADMIN_NAME: 'Rakibul' }, 'test').name).toBe(
      'Rakibul',
    );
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
    expect(issuesFor(valid, 'production')[0]).toMatch(/only runs in development or test/);
  });

  it('reports every problem at once', () => {
    expect(issuesFor({})).toHaveLength(2);
  });
});
