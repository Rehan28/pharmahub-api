import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import type { AppDependencies } from '../src/app.js';

const databaseUp = (): Promise<void> => Promise.resolve();

function app(overrides: Partial<AppDependencies> = {}) {
  return createApp({ checkDatabase: databaseUp, ...overrides });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /health (liveness)', () => {
  it('returns 200 with { status: "ok" }', async () => {
    const response = await request(app()).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('responds with JSON', async () => {
    const response = await request(app()).get('/health');

    expect(response.headers['content-type']).toMatch(/^application\/json/);
  });

  it('does not reveal the framework in an X-Powered-By header', async () => {
    const response = await request(app()).get('/health');

    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('never touches the database, so a database outage does not restart the app', async () => {
    const checkDatabase = vi.fn(() => Promise.reject(new Error('database down')));

    const response = await request(app({ checkDatabase })).get('/health');

    expect(response.status).toBe(200);
    expect(checkDatabase).not.toHaveBeenCalled();
  });
});

describe('GET /ready (readiness)', () => {
  it('returns 200 with { status: "ready" } when the database answers', async () => {
    const checkDatabase = vi.fn(databaseUp);

    const response = await request(app({ checkDatabase })).get('/ready');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ready' });
    expect(checkDatabase).toHaveBeenCalledOnce();
  });

  it('returns 503 with { status: "unavailable" } when the database check fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const response = await request(
      app({ checkDatabase: () => Promise.reject(new Error('connection refused')) }),
    ).get('/ready');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'unavailable' });
  });

  it('returns 503 when the database does not answer within the timeout', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const never = (): Promise<void> => new Promise<void>(() => undefined);

    const started = Date.now();
    const response = await request(app({ checkDatabase: never, readinessTimeoutMs: 50 })).get(
      '/ready',
    );

    expect(response.status).toBe(503);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  it('keeps the failure reason out of the response and puts it in the log', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const secret = 'password authentication failed for user "pharmahub" at 10.0.0.5';

    const response = await request(
      app({ checkDatabase: () => Promise.reject(new Error(secret)) }),
    ).get('/ready');

    expect(response.text).not.toContain('pharmahub');
    expect(response.text).not.toContain('10.0.0.5');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('password authentication failed'));
  });
});

describe('unknown routes', () => {
  it('return 404', async () => {
    const response = await request(app()).get('/does-not-exist');

    expect(response.status).toBe(404);
  });
});
