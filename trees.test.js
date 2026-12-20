import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scatterTrees, inPolygon } from './trees.js';

// ~220 m square near Kuala Lumpur
const [x0, y0, x1, y1] = [101.71, 3.155, 101.712, 3.157];
const sq = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d], [a, b]];
const whole = [sq(x0, y0, x1, y1)];
const centre = (f) => f.geometry.coordinates[0].slice(0, 8).reduce((s, p) => [s[0] + p[0] / 8, s[1] + p[1] / 8], [0, 0]);

test('trees only inside polygon, deterministic', () => {
  const a = scatterTrees([whole]);
  assert.ok(a.features.length > 200);
  for (const f of a.features) assert.ok(inPolygon(centre(f), whole));
  assert.deepEqual(scatterTrees([whole]), a);
});

test('park split across tiles gives same trees as whole', () => {
  const xm = (x0 + x1) / 2;
  const split = scatterTrees([[sq(x0, y0, xm, y1)], [sq(xm, y0, x1, y1)]]);
  const key = (f) => centre(f).map((v) => v.toFixed(9)).join();
  assert.deepEqual(new Set(split.features.map(key)), new Set(scatterTrees([whole]).features.map(key)));
});

test('no trees in holes', () => {
  const hole = sq(101.7105, 3.1555, 101.7115, 3.1565);
  const withHole = [whole[0], hole];
  for (const f of scatterTrees([withHole]).features) assert.ok(!inPolygon(centre(f), [hole]));
});

test('respects max', () => {
  assert.equal(scatterTrees([whole], { max: 10 }).features.length, 10);
});
