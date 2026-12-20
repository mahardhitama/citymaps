import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatCoords } from './coords.js';

test('DD with hemispheres', () => {
  assert.equal(formatCoords(3.15789, 101.71161), '3.1579° N, 101.7116° E');
  assert.equal(formatCoords(-33.8688, -70.6693), '33.8688° S, 70.6693° W');
});

test('DMS', () => {
  assert.equal(formatCoords(3.1579, 101.7116, 'DMS'), '3°09′28.4″ N, 101°42′41.8″ E');
  assert.equal(formatCoords(48.8584, 2.2945, 'DMS'), '48°51′30.2″ N, 2°17′40.2″ E');
});

test('DMS rounding carries seconds into minutes and degrees', () => {
  assert.equal(formatCoords(10.999999, -0.0, 'DMS'), '11°00′00.0″ N, 0°00′00.0″ E');
});
