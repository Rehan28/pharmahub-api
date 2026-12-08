import { compare, hash } from 'bcryptjs';

/**
 * bcrypt work factor: each +1 doubles the time to hash (and to guess). 12 takes roughly
 * 200–300 ms here: slow for an attacker trying billions of guesses, fine for one login.
 */
export const BCRYPT_COST = 12;

/** bcrypt silently ignores everything after the first 72 bytes, so longer passwords are refused. */
export const MAX_PASSWORD_BYTES = 72;

export function passwordByteLength(password: string): number {
  return Buffer.byteLength(password, 'utf8');
}

/** Hashes a password with bcrypt (random salt included). Store only the result. */
export async function hashPassword(password: string): Promise<string> {
  if (passwordByteLength(password) > MAX_PASSWORD_BYTES) {
    throw new Error(`Password must be at most ${String(MAX_PASSWORD_BYTES)} bytes`);
  }
  return hash(password, BCRYPT_COST);
}

/** Checks a password against a stored bcrypt hash, in constant time. */
export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return compare(password, passwordHash);
}
