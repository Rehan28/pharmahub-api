import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

/**
 * Guards PHARM-101's documentation acceptance criteria so later edits can't
 * silently break them.
 */
const backlog = readFileSync(new URL('../docs/backlog.md', import.meta.url), 'utf8');
const scope = readFileSync(new URL('../docs/scope.md', import.meta.url), 'utf8');

/**
 * Splits the backlog into one chunk per "### " heading. Every level-3 heading is
 * treated as a story, so a mistyped one ("### US 07") fails the tests instead of
 * being skipped.
 */
function stories(): { heading: string; id: string; body: string }[] {
  return backlog
    .split(/^### /m)
    .slice(1)
    .map((chunk) => {
      const heading = chunk.split(/\r?\n/, 1)[0] ?? '';
      return { heading, id: heading.split(' ', 1)[0] ?? '', body: chunk };
    });
}

/** The story count the backlog's own summary table claims ("**26 stories**"). */
function declaredStoryCount(): number {
  const match = /\*\*(\d+) stories\*\*/.exec(backlog);
  return match?.[1] === undefined ? Number.NaN : Number(match[1]);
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

  it('uses "### US-NN Title" for every story heading', () => {
    const malformed = all.map((story) => story.heading).filter((h) => !/^US-\d{2} \S/.test(h));
    expect(malformed).toEqual([]);
  });

  it('numbers stories US-01, US-02, ... with no gaps', () => {
    const expected = all.map((_story, index) => `US-${String(index + 1).padStart(2, '0')}`);
    expect(all.map((story) => story.id)).toEqual(expected);
  });

  it('has as many stories as the summary table says', () => {
    expect(all.length).toBe(declaredStoryCount());
  });

  it('covers all 6 epics', () => {
    for (const epic of ['Auth', 'Catalog', 'Inventory', 'Retail orders', 'Wholesale', 'Admin']) {
      expect(backlog).toMatch(new RegExp(`^## E\\d ${epic}$`, 'm'));
    }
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

  // Checks the intent (no other sellers on the platform), not one exact sentence,
  // so rewording the row doesn't break CI.
  it('names shops selling to customers on the platform as out of scope', () => {
    expect(outOfScope).toMatch(/shops? selling|marketplace|third-party sellers?/i);
  });
});
