import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

/**
 * Runs the real entry point in a child process, the way `pnpm dev` and Docker
 * do. Importing src/index.ts in-process would start a server.
 */
function startWithEnv(env: Record<string, string>) {
  return spawnSync(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
    cwd: repoRoot,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    timeout: 20_000,
  });
}

describe('startup with invalid configuration', () => {
  it('exits with code 1 and a one-line error, without a stack trace', () => {
    const result = startWithEnv({ PORT: '3e3' });
    const stderrLines = result.stderr.trim().split(/\r?\n/);

    expect(result.status).toBe(1);
    expect(stderrLines).toEqual([
      'Invalid configuration: PORT must be an integer between 1 and 65535, got "3e3"',
    ]);
  }, 30_000);
});
