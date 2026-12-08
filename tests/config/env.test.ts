import { describe, expect, it } from 'vitest';

import { ConfigError, DEFAULT_PORT, parseEnv } from '../../src/config/env.js';

const DATABASE_URL = 'postgresql://pharmahub:secret@localhost:5432/pharmahub';

/** A valid environment, with `overrides` applied on top. */
function env(overrides: Record<string, string | undefined> = {}): NodeJS.ProcessEnv {
  return { DATABASE_URL, ...overrides };
}

/** Runs parseEnv and returns its error messages (fails the test if it doesn't throw). */
function issuesFor(input: NodeJS.ProcessEnv): string[] {
  try {
    parseEnv(input);
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return (error as ConfigError).issues;
  }
  throw new Error('expected parseEnv to throw');
}

describe('parseEnv', () => {
  it('returns typed config for a valid environment', () => {
    expect(parseEnv(env({ NODE_ENV: 'test', PORT: '8080' }))).toEqual({
      nodeEnv: 'test',
      port: 8080,
      databaseUrl: DATABASE_URL,
    });
  });

  it('ignores variables it does not know about', () => {
    expect(parseEnv(env({ SOMETHING_ELSE: 'x' }))).not.toHaveProperty('SOMETHING_ELSE');
  });

  describe('NODE_ENV', () => {
    it.each([undefined, ''])('defaults to development when it is %j', (value) => {
      expect(parseEnv(env({ NODE_ENV: value })).nodeEnv).toBe('development');
    });

    it('rejects an unknown value', () => {
      expect(issuesFor(env({ NODE_ENV: 'prod' }))).toEqual([
        'NODE_ENV must be one of development, test or production',
      ]);
    });
  });

  describe('PORT', () => {
    it.each([undefined, ''])('defaults to 3000 when it is %j', (value) => {
      expect(parseEnv(env({ PORT: value })).port).toBe(DEFAULT_PORT);
    });

    it.each([
      ['1', 1],
      ['8080', 8080],
      ['65535', 65535],
    ])('accepts PORT=%s', (raw, expected) => {
      expect(parseEnv(env({ PORT: raw })).port).toBe(expected);
    });

    it.each(['0', '65536', '-1', '3000.5', 'abc', '3000abc'])('rejects PORT=%s', (raw) => {
      expect(issuesFor(env({ PORT: raw }))).toEqual([
        `PORT must be an integer between 1 and 65535, got "${raw}"`,
      ]);
    });

    // Number() accepts these, but nobody writing them in .env means the port they get.
    it.each(['0x1F90', '3e3', ' 3000 ', '+3000'])(
      'rejects PORT=%j that only looks like a number',
      (raw) => {
        expect(issuesFor(env({ PORT: raw }))[0]).toMatch(/PORT must be an integer/);
      },
    );
  });

  describe('DATABASE_URL', () => {
    it.each([undefined, ''])('is required (rejects %j)', (value) => {
      expect(issuesFor(env({ DATABASE_URL: value }))).toEqual([
        'DATABASE_URL is required. Copy .env.example to .env and set it.',
      ]);
    });

    it.each(['postgres://u:p@localhost/pharmahub', 'postgresql://u:p@db.internal:6543/pharmahub'])(
      'accepts %s',
      (url) => {
        expect(parseEnv(env({ DATABASE_URL: url })).databaseUrl).toBe(url);
      },
    );

    it.each([
      ['another database', 'mysql://u:p@localhost:3306/pharmahub'],
      ['no scheme', 'localhost:5432/pharmahub'],
      ['no database name', 'postgresql://u:p@localhost:5432'],
      ['not a URL', 'not a url'],
    ])('rejects %s', (_label, url) => {
      expect(issuesFor(env({ DATABASE_URL: url }))[0]).toMatch(
        /^DATABASE_URL must be a PostgreSQL connection string/,
      );
    });

    it('never puts the password from the value in the error message', () => {
      const [message] = issuesFor(env({ DATABASE_URL: 'mysql://admin:Sup3rS3cret@db/pharmahub' }));
      expect(message).not.toContain('Sup3rS3cret');
    });
  });

  it('reports every problem at once, not just the first', () => {
    expect(issuesFor({ PORT: 'abc', NODE_ENV: 'prod' })).toHaveLength(3);
  });
});
