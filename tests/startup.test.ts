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

const VALID_DATABASE_URL = 'postgresql://pharmahub:secret@localhost:5432/pharmahub';

describe('startup with invalid configuration', () => {
  it('exits with code 1 and a one-line error, without a stack trace', () => {
    const result = startWithEnv({ PORT: '3e3', DATABASE_URL: VALID_DATABASE_URL });
    const stderrLines = result.stderr.trim().split(/\r?\n/);

    expect(result.status).toBe(1);
    expect(stderrLines).toEqual([
      'Invalid configuration: PORT must be an integer between 1 and 65535, got "3e3"',
    ]);
  }, 30_000);

  // DATABASE_URL is set to "" rather than left out: dotenv never overwrites a variable that
  // already exists, so a developer's local .env can't fill it in and hide the failure.
  it('fails fast with a clear error when DATABASE_URL is missing', () => {
    const result = startWithEnv({ PORT: '3000', DATABASE_URL: '' });
    const stderrLines = result.stderr.trim().split(/\r?\n/);

    expect(result.status).toBe(1);
    expect(stderrLines).toEqual([
      'Invalid configuration: DATABASE_URL is required. Copy .env.example to .env and set it.',
    ]);
  }, 30_000);
});

describe('startup when the database is unreachable', () => {
  // Port 1 on localhost has nothing listening, so the connection is refused straight away.
  // No real database is needed, so this runs in CI too.
  it('exits with code 1 and one line naming the host, without the password', () => {
    const result = startWithEnv({
      PORT: '3000',
      DATABASE_URL: 'postgresql://pharmahub:Sup3rS3cret@127.0.0.1:1/pharmahub',
    });
    const stderrLines = result.stderr.trim().split(/\r?\n/);

    expect(result.status).toBe(1);
    expect(stderrLines).toHaveLength(1);
    expect(stderrLines[0]).toMatch(
      /^Cannot connect to the database at 127\.0\.0\.1:1\/pharmahub: .+\. Is Postgres running \(pnpm db:up\)/,
    );
    expect(result.stderr).not.toContain('Sup3rS3cret');
    expect(result.stdout).not.toContain('listening');
  }, 30_000);
});
