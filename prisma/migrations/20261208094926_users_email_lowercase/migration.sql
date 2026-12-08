-- Emails are stored lowercase, so "A@x.com" and "a@x.com" can't become two accounts.
-- The app normalizes with normalizeEmail() (src/lib/email.ts); this makes the database
-- refuse any write that skipped it. Added by hand: Prisma can't express CHECK constraints
-- in schema.prisma, so `prisma migrate dev` won't create or drop it.
--
-- Safe on existing data only if every email is already lowercase. If this ever fails on a
-- database, fix the rows first: UPDATE users SET email = lower(email) (after checking for
-- duplicates that differ only by case).
ALTER TABLE "users"
  ADD CONSTRAINT "users_email_lowercase" CHECK ("email" = lower("email"));
