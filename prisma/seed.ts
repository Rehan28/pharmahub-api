/**
 * Seeds the local database with one SUPER_ADMIN. Run with `pnpm db:seed`
 * (which runs `prisma db seed`). Safe to run again: it upserts by email.
 */
import { ConfigError, loadEnv } from '../src/config/env.js';
import { Role } from '../src/generated/prisma/client.js';
import { hashPassword } from '../src/lib/password.js';
import {
  connectionErrorReason,
  describeDatabaseTarget,
  disconnectPrisma,
  initPrisma,
} from '../src/lib/prisma.js';
import { parseSeedEnv } from './seed-config.js';

async function main(): Promise<void> {
  const env = loadEnv(); // also loads .env into process.env
  const seed = parseSeedEnv(process.env, env);
  const passwordHash = await hashPassword(seed.password);

  try {
    const prisma = initPrisma(env.databaseUrl);
    // Only for the log line; the upsert below is what makes re-running safe.
    const existed =
      (await prisma.user.findUnique({ where: { email: seed.email }, select: { id: true } })) !==
      null;
    await prisma.user.upsert({
      where: { email: seed.email },
      create: { email: seed.email, name: seed.name, passwordHash, role: Role.SUPER_ADMIN },
      // Running the seed again resets the account to what .env says.
      update: { name: seed.name, passwordHash, role: Role.SUPER_ADMIN, isActive: true },
    });
    console.info(`Super admin ${seed.email} ${existed ? 'updated' : 'created'}.`);
  } catch (error) {
    throw new Error(
      `Seeding failed at ${describeDatabaseTarget(env.databaseUrl)}: ${connectionErrorReason(error)}. ` +
        'Is Postgres running (pnpm db:up) and are migrations applied (pnpm db:migrate)?',
      { cause: error },
    );
  }
}

try {
  await main();
} catch (error) {
  if (error instanceof ConfigError) {
    for (const issue of error.issues) {
      console.error(`Invalid seed configuration: ${issue}`);
    }
  } else {
    console.error(error instanceof Error ? error.message : String(error));
  }
  process.exitCode = 1;
} finally {
  await disconnectPrisma();
}
