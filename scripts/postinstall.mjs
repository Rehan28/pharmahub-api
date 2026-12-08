// Runs `prisma generate` after `pnpm install`, so a fresh clone has the typed client in
// src/generated/prisma. Plain JavaScript: it runs at install time, before tsx exists.
//
// Skips when the Prisma CLI isn't installed. That is what `pnpm install --prod` looks
// like (prisma is a devDependency), and production doesn't need to generate anything:
// `pnpm build` already compiled the client into dist/generated/prisma.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/** Path of the Prisma CLI entry point, or undefined if the CLI isn't installed. */
function findPrismaCli() {
  try {
    return require.resolve('prisma/build/index.js');
  } catch {
    return undefined;
  }
}

const cli = findPrismaCli();
if (cli === undefined) {
  console.info(
    'postinstall: Prisma CLI not installed (production install), skipping prisma generate. ' +
      'The compiled client in dist/generated/prisma is used instead.',
  );
} else {
  const result = spawnSync(process.execPath, [cli, 'generate'], { stdio: 'inherit' });
  process.exitCode = result.status ?? 1;
}
