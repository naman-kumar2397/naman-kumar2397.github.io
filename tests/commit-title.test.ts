import { test } from 'node:test';
import assert from 'node:assert/strict';
import { branches, commits, type Branch } from '../src/data/journey.ts';
import { commitTitle } from '../src/lib/commit-title.ts';

const B = branches as Record<string, Branch>;

test('row titles drop git jargon', () => {
  for (const c of commits) {
    const t = commitTitle(c, B);
    assert.ok(t.length > 0, c.message);
    assert.doesNotMatch(t, /^Merge\b|^[a-z]+(\(.*\))?:/, t);
    assert.doesNotMatch(t, /'(work|project|edu)\//, t);
  }
});

test('merges name what shipped or ended, and keep the outcome', () => {
  const m = commits.find((c) => c.kind === 'merge' && c.source === 'bedrock')!;
  assert.equal(commitTitle(m, B), 'Shipped AI gateway – live in production');
  const r = commits.find((c) => c.kind === 'merge' && c.source === 'cvent')!;
  assert.match(commitTitle(r, B), /^Moved on from /);
});
