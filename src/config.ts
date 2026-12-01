export const DEFAULT_PORT = 3000;

/**
 * Reads the HTTP port from the environment. Takes `env` as a parameter so tests
 * can pass their own values instead of changing the global `process.env`.
 */
export function readPort(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.PORT;
  if (raw === undefined || raw === '') {
    return DEFAULT_PORT;
  }
  // Digits only: Number() alone would also accept "0x1F90", "3e3", " 3000 " and "+3000".
  const port = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be an integer between 1 and 65535, got "${raw}"`);
  }
  return port;
}
