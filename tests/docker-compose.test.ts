import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * Guards docker-compose.yml with `docker compose config`, which resolves the file
 * without starting anything (the Docker engine doesn't need to be running).
 */
const repoRoot = fileURLToPath(new URL('..', import.meta.url));

interface ComposePort {
  host_ip?: string;
  target: number;
}
interface ComposeService {
  image: string;
  ports?: ComposePort[];
  volumes?: { type: string; source: string; target: string }[];
  healthcheck?: { test: string[] };
}
interface ComposeConfig {
  services: Record<string, ComposeService>;
  volumes?: Record<string, unknown>;
}

/** Runs `docker compose config` with only `envFile`, ignoring the developer's shell and .env. */
function composeConfig(envFile: string) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => !/^(POSTGRES|REDIS|ADMINER)_/.test(key) && key !== 'COMPOSE_FILE',
    ),
  );
  return spawnSync('docker', ['compose', '--env-file', envFile, 'config', '--format', 'json'], {
    cwd: repoRoot,
    env,
    encoding: 'utf8',
    timeout: 20_000,
  });
}

function resolvedConfig(): ComposeConfig {
  const result = composeConfig(join(repoRoot, '.env.example'));
  expect(result.error, 'is the docker CLI installed?').toBeUndefined();
  expect(result.stderr).toBe('');
  return JSON.parse(result.stdout) as ComposeConfig;
}

describe('docker-compose.yml', () => {
  const config = resolvedConfig();
  const service = (name: string): ComposeService => {
    const found = config.services[name];
    if (found === undefined) {
      throw new Error(`docker-compose.yml has no "${name}" service`);
    }
    return found;
  };

  it('defines postgres 16, redis 7 and adminer', () => {
    expect(service('postgres').image).toBe('postgres:16');
    expect(service('redis').image).toBe('redis:7');
    expect(service('adminer').image).toMatch(/^adminer(:|$)/);
  });

  it('only publishes ports on localhost, never on every network interface', () => {
    const ports = Object.values(config.services).flatMap((s) => s.ports ?? []);
    expect(ports.length).toBeGreaterThan(0);
    for (const port of ports) {
      expect(port.host_ip, `port ${String(port.target)}`).toBe('127.0.0.1');
    }
  });

  it('keeps postgres and redis data in named volumes so it survives `docker compose down`', () => {
    expect(service('postgres').volumes).toContainEqual(
      expect.objectContaining({
        type: 'volume',
        source: 'pgdata',
        target: '/var/lib/postgresql/data',
      }),
    );
    expect(service('redis').volumes).toContainEqual(
      expect.objectContaining({ type: 'volume', source: 'redisdata', target: '/data' }),
    );
    expect(Object.keys(config.volumes ?? {})).toEqual(
      expect.arrayContaining(['pgdata', 'redisdata']),
    );
  });

  it('has health checks for postgres and redis, so `up --wait` waits until they accept connections', () => {
    expect(service('postgres').healthcheck?.test.join(' ')).toContain('pg_isready');
    expect(service('redis').healthcheck?.test.join(' ')).toContain('ping');
  });

  // One variable missing at a time: some Compose versions list every missing variable,
  // others stop at the first one, so a single run can't check all three everywhere.
  const credentials = {
    POSTGRES_USER: 'pharmahub',
    POSTGRES_PASSWORD: 'pharmahub_local_dev',
    POSTGRES_DB: 'pharmahub',
  };

  it.each(Object.keys(credentials))(
    'refuses to start postgres without %s instead of using an empty value',
    (missing) => {
      const lines = Object.entries(credentials)
        .filter(([name]) => name !== missing)
        .map(([name, value]) => `${name}=${value}`);
      const envFile = join(mkdtempSync(join(tmpdir(), 'pharmahub-compose-')), '.env');
      writeFileSync(envFile, `${lines.join('\n')}\n`);

      const result = composeConfig(envFile);

      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain(`Set ${missing} in .env`);
    },
  );
});
