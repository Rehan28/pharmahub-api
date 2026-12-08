import { describe, expect, it } from 'vitest';

import { connectionErrorReason, describeDatabaseTarget } from '../../src/lib/prisma.js';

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
  // Shape of a real Prisma 7 error when Postgres is stopped (captured from P2010).
  const prismaError = new Error(
    '\nInvalid `prisma.$queryRaw()` invocation:\n\n\nRaw query failed. Code: `N/A`. ' +
      "Message: `Can't reach database server at 127.0.0.1:1`",
  );

  it("extracts the driver's own message from Prisma's long error", () => {
    expect(connectionErrorReason(prismaError)).toBe("Can't reach database server at 127.0.0.1:1");
  });

  it('extracts Postgres errors such as a wrong password', () => {
    const error = new Error(
      'Raw query failed. Code: `28P01`. Message: `password authentication failed for user "pharmahub"`',
    );
    expect(connectionErrorReason(error)).toBe(
      'password authentication failed for user "pharmahub"',
    );
  });

  it('falls back to the last line of an unexpected error', () => {
    expect(connectionErrorReason(new Error('first line\nsocket hang up'))).toBe('socket hang up');
  });

  it('handles values that are not Error objects', () => {
    expect(connectionErrorReason('boom')).toBe('boom');
  });
});
