/**
 * Graceful shutdown with a hard deadline. Docker and Kubernetes send SIGTERM, wait a grace
 * period (10 s for Docker by default), then SIGKILL. Finishing or giving up before that means we
 * always get a log line and a deliberate exit code instead of being killed silently.
 */

/** Below Docker's default 10 s grace period, so our own exit wins the race against SIGKILL. */
export const SHUTDOWN_TIMEOUT_MS = 8_000;

export interface ShutdownDependencies {
  /** Stops accepting connections and calls `done` once in-flight requests finish (server.close). */
  closeServer: (done: () => void) => void;
  /** Releases the database pool. */
  disconnect: () => Promise<void>;
  /** process.exit in production; a spy in tests. */
  exit: (code: number) => void;
  timeoutMs?: number;
}

/** Returns the handler to register for SIGINT and SIGTERM. */
export function createShutdownHandler({
  closeServer,
  disconnect,
  exit,
  timeoutMs = SHUTDOWN_TIMEOUT_MS,
}: ShutdownDependencies): (signal: NodeJS.Signals) => void {
  let shuttingDown = false;

  return (signal) => {
    if (shuttingDown) {
      // A second Ctrl+C (or SIGTERM) means "stop waiting".
      console.error(`${signal} received again, exiting immediately`);
      exit(1);
      return;
    }
    shuttingDown = true;
    console.info(`${signal} received, shutting down (deadline ${String(timeoutMs)} ms)`);

    const deadline = setTimeout(() => {
      console.error(
        `Shutdown timed out after ${String(timeoutMs)} ms with requests still open, exiting`,
      );
      exit(1);
    }, timeoutMs);
    // The timer alone must not keep the process alive; open requests do that.
    deadline.unref();

    closeServer(() => {
      disconnect().then(
        () => {
          clearTimeout(deadline);
          exit(0);
        },
        (error: unknown) => {
          clearTimeout(deadline);
          console.error(
            `Error while disconnecting from the database: ${error instanceof Error ? error.message : String(error)}`,
          );
          exit(1);
        },
      );
    });
  };
}
