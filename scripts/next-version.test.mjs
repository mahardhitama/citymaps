import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextVersion } from './next-version.mjs';

const dec = new Date('2026-12-20T12:00:00Z');

test('first release of the month is MICRO 0', () => {
  assert.equal(nextVersion([], dec), 'v2026.12.0');
  assert.equal(nextVersion(['v2026.11.4'], dec), 'v2026.12.0');
});

test('counts up numerically, ignoring other tags', () => {
  assert.equal(nextVersion(['v2026.12.0', 'v2026.12.9', 'v2026.12.10', 'v1.1.0', 'v2026.12.x', 'v2026.120.3'], dec), 'v2026.12.11');
});

test('month comes from UTC', () => {
  assert.equal(nextVersion([], new Date('2027-01-01T00:30:00Z')), 'v2027.1.0');
});
