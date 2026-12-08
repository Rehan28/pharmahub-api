import { describe, expect, it } from 'vitest';

import {
  BCRYPT_COST,
  MAX_PASSWORD_BYTES,
  hashPassword,
  verifyPassword,
} from '../../src/lib/password.js';

describe('hashPassword / verifyPassword', () => {
  const password = 'correct horse battery staple';

  it('produces a bcrypt hash with our cost factor, never the plain password', async () => {
    const hash = await hashPassword(password);

    expect(hash).toMatch(new RegExp(`^\\$2[aby]\\$${String(BCRYPT_COST)}\\$.{53}$`));
    expect(hash).not.toContain(password);
  });

  it('verifies the right password and rejects a wrong one', async () => {
    const hash = await hashPassword(password);

    expect(await verifyPassword(password, hash)).toBe(true);
    expect(await verifyPassword('correct horse battery stapler', hash)).toBe(false);
  });

  it('uses a random salt, so the same password hashes differently each time', async () => {
    const [first, second] = await Promise.all([hashPassword(password), hashPassword(password)]);

    expect(first).not.toBe(second);
  });

  it(`refuses passwords longer than ${String(MAX_PASSWORD_BYTES)} bytes, which bcrypt would truncate`, async () => {
    await expect(hashPassword('a'.repeat(MAX_PASSWORD_BYTES))).resolves.toBeTypeOf('string');
    await expect(hashPassword('a'.repeat(MAX_PASSWORD_BYTES + 1))).rejects.toThrow(
      /at most 72 bytes/,
    );
  });

  it('counts bytes, not characters (each "é" is 2 bytes in UTF-8)', async () => {
    await expect(hashPassword('é'.repeat(37))).rejects.toThrow(/at most 72 bytes/);
  });
}, 30_000);
