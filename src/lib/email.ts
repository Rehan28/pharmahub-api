/**
 * The one way to turn an email into the form we store and look up. Every path that
 * writes or finds a user by email (seed now; register and login in PHARM-105) must use
 * it, so "A@x.com" and "a@x.com" are the same account. The database backs this up with
 * CHECK (email = lower(email)) on users (migration users_email_lowercase).
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
