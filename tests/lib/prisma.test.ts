import { describe, expect, it } from 'vitest';

import {
  connectionErrorReason,
  describeDatabaseTarget,
  disconnectPrisma,
  getPrisma,
  initPrisma,
} from '../../src/lib/prisma.js';

describe('initPrisma / getPrisma', () => {
  // Creating a PrismaClient doesn't connect; nothing here needs a database.
  const url = 'postgresql://u:p@127.0.0.1:1/pharmahub';

  it('refuses to hand out a client before startup has created one', async () => {
    await disconnectPrisma();
    expect(() => getPrisma()).toThrow(/before initPrisma/);
  });

  it('creates one client and keeps returning that same one', async () => {
    const first = initPrisma(url);

    expect(initPrisma(url)).toBe(first);
    expect(getPrisma()).toBe(first);

    await disconnectPrisma();
    expect(() => getPrisma()).toThrow(/before initPrisma/);
  });
});

describe('describeDatabaseTarget', () => {
  it('shows host, port and database name', () => {
    expect(describeDatabaseTarget('postgresql://pharmahub:secret@localhost:5433/pharmahub')).toBe(
      'localhost:5433/pharmahub',
    );
  });

  it('fills in the default Postgres port when the URL has none', () => {
    expect(describeDatabaseTarget('postgres://u:p@db.internal/pharmahub')).toBe(
      'db.internal:5432/pharmahub',
    );
  });

  it('never includes the user or password', () => {
    const target = describeDatabaseTarget(
      'postgresql://admin:Sup3rS3cret@localhost:5432/pharmahub',
    );
    expect(target).not.toContain('admin');
    expect(target).not.toContain('Sup3rS3cret');
  });
});

describe('connectionErrorReason', () => {
  // Shapes captured from real Prisma 7.10 / @prisma/adapter-pg errors against Docker Postgres.
  const HEADER = '\nInvalid `prisma.$queryRaw()` invocation:\n\n\n';

  /** An Error with the extra fields Prisma puts on PrismaClientKnownRequestError. */
  function prismaError(message: string, fields: { code?: string; meta?: unknown }): Error {
    return Object.assign(new Error(message), fields);
  }

  function adapterMeta(cause: Record<string, unknown>): unknown {
    return { driverAdapterError: { name: 'DriverAdapterError', cause } };
  }

  // The bug from review: with "localhost" (the .env.example default), pg tries ::1 and
  // 127.0.0.1, and Prisma passes the ECONNREFUSED through with an empty message.
  it('explains a refused connection that Prisma did not wrap (localhost, server stopped)', () => {
    expect(connectionErrorReason(prismaError(HEADER, { code: 'ECONNREFUSED' }))).toBe(
      'connection refused (nothing is listening on that host and port)',
    );
  });

  it.each([
    ['ETIMEDOUT', 'connection timed out'],
    ['ENOTFOUND', 'host not found'],
    ['EHOSTUNREACH', 'host unreachable'],
  ])('explains the network error %s', (code, reason) => {
    expect(connectionErrorReason(prismaError(HEADER, { code }))).toBe(reason);
  });

  it('names host and port when the driver says the server is not reachable', () => {
    const error = prismaError(`${HEADER}Raw query failed. Code: N/A.`, {
      code: 'P2010',
      meta: adapterMeta({ kind: 'DatabaseNotReachable', host: '127.0.0.1', port: 1 }),
    });

    expect(connectionErrorReason(error)).toBe("can't reach database server at 127.0.0.1:1");
  });

  it('leaves the port out when the driver gives only a host (unknown host name)', () => {
    const error = prismaError(HEADER, {
      code: 'P2010',
      meta: adapterMeta({ kind: 'DatabaseNotReachable', host: 'no-such-host.invalid' }),
    });

    expect(connectionErrorReason(error)).toBe(
      "can't reach database server at no-such-host.invalid",
    );
  });

  it.each([
    ['28P01', 'AuthenticationFailed', 'password authentication failed for user "pharmahub"'],
    ['3D000', 'DatabaseDoesNotExist', 'database "nope" does not exist'],
  ])("uses Postgres's own message for error %s", (originalCode, kind, originalMessage) => {
    const error = prismaError(HEADER, {
      code: 'P2010',
      meta: adapterMeta({ originalCode, originalMessage, kind }),
    });

    expect(connectionErrorReason(error)).toBe(originalMessage);
  });

  it('falls back to the driver kind when there is no message', () => {
    const error = prismaError(HEADER, {
      code: 'P2010',
      meta: adapterMeta({ kind: 'TlsConnectionError' }),
    });

    expect(connectionErrorReason(error)).toBe('TlsConnectionError');
  });

  it("falls back to the last useful line, never to Prisma's header", () => {
    expect(connectionErrorReason(new Error('first line\nsocket hang up'))).toBe('socket hang up');
    expect(connectionErrorReason(prismaError(HEADER, {}))).toBe('unknown error');
    expect(connectionErrorReason(prismaError(HEADER, { code: 'P1001' }))).toBe(
      'unknown error (P1001)',
    );
  });

  it('handles values that are not Error objects', () => {
    expect(connectionErrorReason('boom')).toBe('boom');
  });
});
