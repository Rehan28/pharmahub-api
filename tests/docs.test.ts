import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

/**
 * Guards PHARM-101's documentation acceptance criteria so later edits can't
 * silently break them.
 */
const backlog = readFileSync(new URL('../docs/backlog.md', import.meta.url), 'utf8');
const scope = readFileSync(new URL('../docs/scope.md', import.meta.url), 'utf8');

/** Splits the backlog into one chunk per "### US-NN ..." story. */
function stories(): { id: string; body: string }[] {
  return backlog
    .split(/^### /m)
    .slice(1)
    .filter((chunk) => chunk.startsWith('US-'))
    .map((chunk) => ({ id: chunk.split(/\s/, 1)[0] ?? '', body: chunk }));
}

function section(markdown: string, heading: string): string {
  const start = markdown.indexOf(`## ${heading}`);
  if (start === -1) {
    return '';
  }
  const next = markdown.indexOf('\n## ', start + 1);
  return markdown.slice(start, next === -1 ? undefined : next);
}

describe('docs/backlog.md', () => {
  const all = stories();

  it('has about 25 user stories', () => {
    expect(all.length).toBeGreaterThanOrEqual(20);
    expect(all.length).toBeLessThanOrEqual(30);
  });

  it('covers all 6 epics', () => {
    for (const epic of ['Auth', 'Catalog', 'Inventory', 'Retail orders', 'Wholesale', 'Admin']) {
      expect(backlog).toMatch(new RegExp(`^## E\\d ${epic}$`, 'm'));
    }
  });

  it('has unique story ids', () => {
    const ids = all.map((story) => story.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(all.map((story) => [story.id, story.body] as const))(
    '%s has at least two complete Given/When/Then criteria',
    (_id, body) => {
      const given = body.match(/\*\*Given\*\*/g)?.length ?? 0;
      const when = body.match(/\*\*When\*\*/g)?.length ?? 0;
      const then = body.match(/\*\*Then\*\*/g)?.length ?? 0;

      expect(given).toBeGreaterThanOrEqual(2);
      expect(when).toBe(given);
      expect(then).toBe(given);
    },
  );

  it.each(all.map((story) => [story.id, story.body] as const))(
    '%s has a MoSCoW priority and Fibonacci story points',
    (_id, body) => {
      expect(body).toMatch(/\*\*Priority:\*\* (Must|Should|Could|Won't)/);
      expect(body).toMatch(/\*\*Points:\*\* (1|2|3|5|8|13)\b/);
    },
  );
});

describe('docs/scope.md', () => {
  const outOfScope = section(scope, 'Out of scope');

  it('has in scope, out of scope and assumptions sections', () => {
    expect(section(scope, 'In scope')).not.toBe('');
    expect(outOfScope).not.toBe('');
    expect(section(scope, 'Assumptions')).not.toBe('');
  });

  it('names the mobile app as out of scope', () => {
    expect(outOfScope).toMatch(/mobile app/i);
  });

  it('names shops selling to customers on the platform as out of scope', () => {
    expect(outOfScope).toMatch(/shops selling to customers on the platform/i);
  });
});
