import { describe, expect, it } from 'vitest';

import { DEFAULT_PORT, readPort } from '../src/config.js';

describe('readPort', () => {
  it('defaults to 3000 when PORT is not set', () => {
    expect(readPort({})).toBe(DEFAULT_PORT);
  });

  it('defaults to 3000 when PORT is an empty string', () => {
    expect(readPort({ PORT: '' })).toBe(DEFAULT_PORT);
  });

  it.each([
    ['1', 1],
    ['8080', 8080],
    ['65535', 65535],
  ])('accepts PORT=%s', (raw, expected) => {
    expect(readPort({ PORT: raw })).toBe(expected);
  });

  it.each(['0', '65536', '-1', '3000.5', 'abc', '3000abc'])('rejects PORT=%s', (raw) => {
    expect(() => readPort({ PORT: raw })).toThrow(/PORT must be an integer between 1 and 65535/);
  });

  // Number() accepts these, but nobody writing them in .env means the port they get.
  it.each(['0x1F90', '3e3', ' 3000 ', '+3000'])(
    'rejects PORT=%j that only looks like a number',
    (raw) => {
      expect(() => readPort({ PORT: raw })).toThrow(/PORT must be an integer/);
    },
  );
});
