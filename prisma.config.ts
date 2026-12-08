import { config as loadDotenv } from 'dotenv';
import { defineConfig } from 'prisma/config';

// The Prisma CLI does not read .env by itself (since Prisma 7), so load it here.
loadDotenv({ quiet: true });

const databaseUrl = process.env.DATABASE_URL;

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    // Run by `prisma db seed` (pnpm db:seed).
    seed: 'tsx prisma/seed.ts',
  },
  // Only set when present: `prisma generate` runs on every `pnpm install` (postinstall),
  // including a fresh clone with no .env yet, and it doesn't need a database.
  // Commands that do (migrate, studio) stop with Prisma's own "no datasource URL" error.
  ...(databaseUrl ? { datasource: { url: databaseUrl } } : {}),
});
