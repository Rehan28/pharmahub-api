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
  // Port 1 has nothing listening, so the connection is refused straight away. No real
  // database is needed, so this runs in CI too. "localhost" is the .env.example default and
  // fails differently from 127.0.0.1 (it resolves to ::1 and 127.0.0.1), so test both.
  it.each(['127.0.0.1', 'localhost'])(
    'exits with code 1 and one readable line for host %s, without the password',
    (host) => {
      const result = startWithEnv({
        PORT: '3000',
        DATABASE_URL: `postgresql://pharmahub:Sup3rS3cret@${host}:1/pharmahub`,
      });
      const stderrLines = result.stderr.trim().split(/\r?\n/);

      expect(result.status).toBe(1);
      expect(stderrLines).toHaveLength(1);
      expect(stderrLines[0]).toContain(`Cannot connect to the database at ${host}:1/pharmahub: `);
      // The reason must say what went wrong, not echo Prisma's "Invalid ... invocation" header.
      expect(stderrLines[0]).toMatch(/: (connection refused|can't reach database server)/);
      expect(stderrLines[0]).not.toContain('invocation');
      expect(result.stderr).not.toContain('Sup3rS3cret');
      expect(result.stdout).not.toContain('listening');
    },
    30_000,
  );

  // 10.255.255.1 is a private address nobody answers on: packets are dropped rather than
  // refused, so only our connect timeout can end the wait. Without it this child process
  // would still be waiting when spawnSync kills it at 20 s (status null, not 1).
  it('gives up on a host that never answers, instead of hanging', () => {
    const started = Date.now();
    const result = startWithEnv({
      PORT: '3000',
      DATABASE_URL: 'postgresql://pharmahub:Sup3rS3cret@10.255.255.1:5432/pharmahub',
    });
    const stderrLines = result.stderr.trim().split(/\r?\n/);

    expect(result.status, 'process was killed: the connect timeout did not fire').toBe(1);
    expect(Date.now() - started).toBeLessThan(20_000);
    expect(stderrLines).toHaveLength(1);
    expect(stderrLines[0]).toContain(
      'Cannot connect to the database at 10.255.255.1:5432/pharmahub: ',
    );
    expect(result.stderr).not.toContain('Sup3rS3cret');
  }, 30_000);
});
