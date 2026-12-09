import { test } from 'node:test';
import assert from 'node:assert/strict';
import { START_MONTH, yearsSince, yearsOfExperience, profileSummary } from '../src/lib/years.ts';

test('career start comes from the earliest role', () => {
  assert.equal(START_MONTH, '2019-01');
});

test('years round to the nearest year, 6 months rounds up', () => {
  assert.equal(yearsSince('2019-01', new Date(2026, 6, 1)), 8); // 7y 6m
  assert.equal(yearsSince('2019-01', new Date(2026, 5, 30)), 7); // 7y 5m
  assert.equal(yearsSince('2019-01', new Date(2026, 11, 9)), 8);
  assert.equal(yearsOfExperience(new Date(2026, 11, 9)), 8);
});

test('summary has no unfilled token', () => {
  assert.ok(!profileSummary().includes('{years}'));
});
