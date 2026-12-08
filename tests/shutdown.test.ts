import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createShutdownHandler, SHUTDOWN_TIMEOUT_MS } from '../src/shutdown.js';
import type { ShutdownDependencies } from '../src/shutdown.js';

/** Lets pending promise callbacks (disconnect().then) run. */
const flushPromises = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

function setup(overrides: Partial<ShutdownDependencies> = {}) {
  const exit = vi.fn<(code: number) => void>();
  const disconnect = vi.fn(() => Promise.resolve());
  const closeServer = vi.fn((done: () => void) => {
    done();
  });
  const shutdown = createShutdownHandler({ closeServer, disconnect, exit, ...overrides });
  return { shutdown, exit, disconnect, closeServer };
}

/** A server whose in-flight request never finishes, so close() never calls back. */
const stuckServer = (): void => undefined;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('createShutdownHandler', () => {
  it('uses a deadline below Docker’s default 10 s grace period', () => {
    expect(SHUTDOWN_TIMEOUT_MS).toBeLessThan(10_000);
  });

  it('closes the server, disconnects the database, then exits 0', async () => {
    const { shutdown, exit, disconnect, closeServer } = setup();

    shutdown('SIGTERM');
    await flushPromises();

    expect(closeServer).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(exit).toHaveBeenCalledExactlyOnceWith(0);
  });

  it('cancels the deadline after a clean shutdown, so it never exits twice', async () => {
    const { shutdown, exit } = setup();

    shutdown('SIGTERM');
    await flushPromises();
    vi.advanceTimersByTime(SHUTDOWN_TIMEOUT_MS * 2);

    expect(exit).toHaveBeenCalledExactlyOnceWith(0);
  });

  it('exits 1 with a log line when in-flight requests outlast the deadline', () => {
    const { shutdown, exit, disconnect } = setup({ closeServer: stuckServer });

    shutdown('SIGTERM');
    vi.advanceTimersByTime(SHUTDOWN_TIMEOUT_MS - 1);
    expect(exit).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(disconnect).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('Shutdown timed out'));
  });

  it('exits 1 immediately on a second signal', () => {
    const closeServer = vi.fn(stuckServer);
    const { shutdown, exit } = setup({ closeServer });

    shutdown('SIGINT');
    shutdown('SIGINT');

    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(closeServer).toHaveBeenCalledOnce();
  });

  it('exits 1 when disconnecting from the database fails', async () => {
    const { shutdown, exit } = setup({
      disconnect: () => Promise.reject(new Error('pool already ended')),
    });

    shutdown('SIGTERM');
    await flushPromises();

    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('pool already ended'));
  });

  it('honours a custom timeout', () => {
    const { shutdown, exit } = setup({ closeServer: stuckServer, timeoutMs: 100 });

    shutdown('SIGTERM');
    vi.advanceTimersByTime(100);

    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
  });
});
