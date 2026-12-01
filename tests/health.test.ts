import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';

describe('GET /health', () => {
  it('returns 200 with { status: "ok" }', async () => {
    const response = await request(createApp()).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('responds with JSON', async () => {
    const response = await request(createApp()).get('/health');

    expect(response.headers['content-type']).toMatch(/^application\/json/);
  });

  it('does not reveal the framework in an X-Powered-By header', async () => {
    const response = await request(createApp()).get('/health');

    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});

describe('unknown routes', () => {
  it('return 404', async () => {
    const response = await request(createApp()).get('/does-not-exist');

    expect(response.status).toBe(404);
  });
});
