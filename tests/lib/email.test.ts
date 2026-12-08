import { describe, expect, it } from 'vitest';

import { normalizeEmail } from '../../src/lib/email.js';

describe('normalizeEmail', () => {
  it.each([
    ['Admin@PharmaHub.LOCAL', 'admin@pharmahub.local'],
    ['  user@example.com\t', 'user@example.com'],
    ['already@lower.case', 'already@lower.case'],
  ])('turns %j into %j', (input, expected) => {
    expect(normalizeEmail(input)).toBe(expected);
  });

  // The database CHECK uses Postgres lower(); the two must agree for every value we store.
  it('gives a value that is already its own lowercase form (what the DB check requires)', () => {
    for (const input of ['MiXeD@Case.Org', ' X@Y.Z ', 'ümlaut@Ex.de']) {
      const stored = normalizeEmail(input);
      expect(stored.toLowerCase()).toBe(stored);
    }
  });
});
